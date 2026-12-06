/**
 * Productos FICTICIOS para probar la app. No son datos reales de la tienda.
 * Se marcan con isExample = true y el nombre termina en "(EJEMPLO)", y se borran en bloque.
 */
import type { ProductInput } from '../repositories/products';

type ExampleProduct = Omit<ProductInput, 'categoryId'> & { category: string };

export const EXAMPLE_PRODUCTS: ExampleProduct[] = [
  {
    name: 'Arroz extra (EJEMPLO)', category: 'Arroz', saleType: 'weight', synonyms: ['arros'],
    presentations: [
      { name: 'Kilo', unitCode: 'kg', quantity: '1', salePrice: '12.00', isPricingBase: true },
      { name: 'Bolsa 5 kg', unitCode: 'bag', quantity: '1', salePrice: '55.00' },
    ],
  },
  {
    name: 'Azúcar rubia (EJEMPLO)', category: 'Azúcar', saleType: 'weight',
    presentations: [{ name: 'Kilo', unitCode: 'kg', quantity: '1', salePrice: '5.00', isPricingBase: true }],
  },
  {
    name: 'Aceite vegetal (EJEMPLO)', category: 'Aceites', saleType: 'volume', densityGPerMl: '0.92',
    presentations: [{ name: 'Botella 1 L', unitCode: 'l', quantity: '1', salePrice: '10.00', isPricingBase: true }],
  },
  {
    name: 'Lentejas (EJEMPLO)', category: 'Granos y menestras', saleType: 'weight',
    presentations: [{ name: 'Kilo', unitCode: 'kg', quantity: '1', salePrice: '8.40', isPricingBase: true }],
  },
  {
    name: 'Huevos (EJEMPLO)', category: 'Abarrotes', saleType: 'unit', synonyms: ['huevo'],
    presentations: [
      { name: 'Unidad', unitCode: 'unit', quantity: '1', salePrice: '0.60', isPricingBase: true },
      { name: 'Docena', unitCode: 'dozen', quantity: '1', salePrice: '7.00' },
    ],
  },
  {
    name: 'Leche evaporada (EJEMPLO)', category: 'Lácteos', saleType: 'unit',
    presentations: [
      { name: 'Lata', unitCode: 'can', quantity: '1', salePrice: '4.20', isPricingBase: true },
      { name: 'Caja x24', unitCode: 'box', quantity: '1', salePrice: '96.00' },
    ],
  },
  {
    name: 'Galletas de soda (EJEMPLO)', category: 'Galletas', saleType: 'unit',
    presentations: [
      { name: 'Paquete', unitCode: 'package', quantity: '1', salePrice: '1.00', isPricingBase: true },
      { name: 'Paquete x6', unitCode: 'box', quantity: '1', salePrice: '5.50' },
    ],
  },
  {
    name: 'Gaseosa 500 ml (EJEMPLO)', category: 'Gaseosas', saleType: 'unit',
    presentations: [{ name: 'Botella', unitCode: 'bottle', quantity: '1', salePrice: '2.50', isPricingBase: true }],
  },
  {
    name: 'Harina sin preparar (EJEMPLO)', category: 'Harinas', saleType: 'weight',
    presentations: [{ name: 'Kilo', unitCode: 'kg', quantity: '1', salePrice: '4.80', isPricingBase: true }],
  },
  {
    name: 'Detergente en polvo (EJEMPLO)', category: 'Productos de limpieza', saleType: 'weight',
    presentations: [
      { name: 'Bolsa 900 g', unitCode: 'g', quantity: '900', salePrice: '9.90', isPricingBase: true, allowsFractions: false },
    ],
  },
];
