"""PICA200 fragment TEV register decoding; numeric enums retain the ROM values."""
import struct

STAGE_BASES = (0xc0, 0xc8, 0xd0, 0xd8, 0xf0, 0xf8)


def commands(buffer, initial=None):
    """Decode masked, consecutive writes, rejecting truncated command lists."""
    if len(buffer) % 8:
        raise ValueError('Lista PICA desalineada')
    words = struct.unpack(f'<{len(buffer)//4}I', buffer)
    registers, writes, i = dict(initial or {}), [], 0
    while i < len(words):
        value, header = words[i:i+2]
        extra = (header >> 20) & 0x7ff
        if i + 2 + extra + (extra & 1) > len(words):
            raise ValueError('Comando PICA truncado')
        values = [value, *words[i+2:i+2+extra]]
        mask = sum(255 << (8*b) for b in range(4) if header & (1 << (16+b)))
        for k, value in enumerate(values):
            reg = (header & 0xffff) + (k if header >> 31 else 0)
            registers[reg] = (registers.get(reg, 0) & ~mask) | (value & mask)
            writes.append((reg, registers[reg]))
        i += 2 + extra + (extra & 1)
    return registers, writes


def rgba(word):
    return [(word >> shift) & 255 for shift in (0, 8, 16, 24)]


def stages(registers):
    """Six TEV stages (source/operand/operation/scale, constants and buffer)."""
    result = []
    update = registers.get(0xe0, 0)
    for i, base in enumerate(STAGE_BASES):
        if any(base + n not in registers for n in (0, 1, 2, 4)):
            raise ValueError(f'Etapa TEV {i} incompleta')
        source, operand, operation = (registers[base+n] for n in range(3))
        scale = registers[base+4]
        result.append(dict(colorSources=[(source >> s) & 15 for s in (0, 4, 8)],
                           alphaSources=[(source >> s) & 15 for s in (16, 20, 24)],
                           colorOperands=[(operand >> s) & 15 for s in (0, 4, 8)],
                           alphaOperands=[(operand >> s) & 7 for s in (12, 16, 20)],
                           colorOperation=operation & 15, alphaOperation=(operation >> 16) & 15,
                           colorScale=1 << (scale & 3), alphaScale=1 << ((scale >> 16) & 3),
                           constant=rgba(registers.get(base+3, 0)),
                           updateColorBuffer=bool(1 <= i <= 4 and update & (1 << (7+i))),
                           updateAlphaBuffer=bool(1 <= i <= 4 and update & (1 << (11+i)))))
    return dict(version=1, stages=result, bufferColor=rgba(registers.get(0xfd, 0)))


def shader(data, address=0):
    """GFShader: shader section +0x10, name +0x20, command size +0x70, data +0xc0."""
    if data[address+0x10:address+0x16] != b'shader':
        raise ValueError('No es GFShader')
    length, = struct.unpack_from('<I', data, address+0x18)
    end = address + 0x20 + length
    size, = struct.unpack_from('<I', data, address+0x70)
    start = address + 0xc0
    if end > len(data) or start + size > end:
        raise ValueError('Comandos GFShader fuera de sección')
    registers, writes = commands(data[start:start+size])
    return dict(name=data[address+0x20:address+0x60].split(b'\0')[0].decode(),
                registers=registers, writes=writes)


def material_tev(shader_data, metadata):
    tev = stages(shader_data['registers'])
    for i, stage in enumerate(tev['stages']):
        assignment = metadata['constantAssignments'][i]
        if assignment >= 6:
            raise ValueError(f'Constante GF fuera de paleta: {assignment}')
        stage['constant'] = metadata['constantColors'][assignment]
        stage['constantIndex'] = assignment
    return tev


def model_luts(data, address):
    """GFModel gfmodel payload: skip name tables, transform, bones; then LUT records."""
    pos = address + 0x20
    section_size, = struct.unpack_from('<I', data, address+0x18)
    end = address + 0x20 + section_size
    for _ in range(4):
        count, = struct.unpack_from('<I', data, pos)
        pos += 4 + count * 68
    # Two bounding vectors and a matrix; an offset/length describe the unknown block.
    pos += 96
    length, offset = struct.unpack_from('<2I', data, pos)
    pos += 16 + length + offset
    count, = struct.unpack_from('<I', data, pos)
    pos += 16
    for _ in range(count):
        for _ in range(2):
            pos += 1 + data[pos]
        pos += 37
    pos = address + ((pos-address+15) & ~15)
    count, length = struct.unpack_from('<2I', data, pos)
    pos += 16
    result = []
    for _ in range(count):
        if pos + 16 + length > end:
            raise ValueError('LUT GFModel fuera de sección')
        hash_id, = struct.unpack_from('<I', data, pos)
        _, writes = commands(data[pos+16:pos+16+length])
        table, index = [0.0]*256, 0
        for reg, value in writes:
            if reg == 0x1c5:
                index = value & 255
            elif 0x1c8 <= reg <= 0x1cf:
                table[index] = (value & 0xfff) / 4095
                index = (index + 1) & 255
        result.append(dict(hash=hash_id, table=table))
        pos += 16 + length
    return result


def texture_sources(writes):
    """GF material uniform v_c[0], float32 WZYX upload, selects UV attributes."""
    index, words = None, []
    for reg, value in writes:
        if reg == 0x2c0:
            index = value
            words = []
        elif 0x2c1 <= reg <= 0x2c8 and index == 0x80000000:
            words.append(value)
            if len(words) == 4:
                values = list(struct.unpack('<4f', struct.pack('<4I', *words)))[::-1]
                if any(v not in (0, 1, 2, 3, 4, 5) for v in values):
                    raise ValueError(f'Fuentes de coordenadas GF desconocidas: {values}')
                return [int(v) for v in values]
    return [0, 0, 0, 0]
