import unittest

import wikidex_compare as w


class NombresWikiDexTest(unittest.TestCase):
    def test_megas_regionales_y_lados(self):
        self.assertEqual(w.candidates('Charizard-Mega-Y', 'front')[:2], ['Mega-Charizard_Y_SL.gif', 'Mega-Charizard_Y_XY.gif'])
        self.assertEqual(w.candidates('Garchomp-Mega', 'front')[0], 'Mega-Garchomp_SL.gif')
        self.assertEqual(w.candidates('Marowak-Alola', 'back'), ['Marowak_de_Alola_espalda_G7.gif', 'Marowak_de_Alola_espalda_G6.gif'])
        self.assertEqual(w.candidates('Mr. Mime', 'front')[1], 'Mr._Mime_XY.gif')

    def test_distancia_de_paleta(self):
        from PIL import Image
        rojo, azul = Image.new('RGBA', (4, 4), (250, 0, 0, 255)), Image.new('RGBA', (4, 4), (0, 0, 250, 255))
        self.assertAlmostEqual(w.palette_distance(rojo, rojo), 0)
        self.assertAlmostEqual(w.palette_distance(rojo, azul), 2)


if __name__ == '__main__':
    unittest.main()
