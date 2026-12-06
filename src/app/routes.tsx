import type { RouteObject } from 'react-router';
import { AppShell } from './AppShell';
import { HomeScreen } from '../features/home/HomeScreen';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { CategoriesScreen } from '../features/categories/CategoriesScreen';
import { CategoryProductsScreen } from '../features/categories/CategoryProductsScreen';
import { ProductDetailScreen } from '../features/product/ProductDetailScreen';
import { SearchScreen } from '../features/search/SearchScreen';
import { CalculatorScreen } from '../features/calculator/CalculatorScreen';
import { FavoritesScreen } from '../features/favorites/FavoritesScreen';
import { AdminScreen } from '../features/admin/AdminScreen';
import { AdminGate } from '../features/admin/AdminGate';
import { AdminProductsScreen } from '../features/admin/AdminProductsScreen';
import { ProductFormScreen } from '../features/admin/ProductFormScreen';
import { PriceChangeScreen } from '../features/admin/PriceChangeScreen';
import { CategoriesAdminScreen } from '../features/admin/CategoriesAdminScreen';
import { InactiveProductsScreen } from '../features/admin/InactiveProductsScreen';
import { ChangePinScreen } from '../features/admin/ChangePinScreen';
import { UnitsScreen } from '../features/admin/UnitsScreen';
import { ProductHistoryScreen } from '../features/history/ProductHistoryScreen';
import { AdminHistoryScreen } from '../features/history/AdminHistoryScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { BackupScreen } from '../features/backup/BackupScreen';
import { NotFoundScreen } from '../features/notfound/NotFoundScreen';

/** Mapa de navegación de la app: 5 pestañas y sus pantallas internas. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'catalogo', element: <CatalogScreen /> },
      { path: 'catalogo/categorias', element: <CategoriesScreen /> },
      { path: 'categoria/:categoryId', element: <CategoryProductsScreen /> },
      { path: 'producto/:productId', element: <ProductDetailScreen /> },
      { path: 'producto/:productId/historial', element: <ProductHistoryScreen /> },
      { path: 'buscar', element: <SearchScreen /> },
      { path: 'calculadora', element: <CalculatorScreen /> },
      { path: 'favoritos', element: <FavoritesScreen /> },
      {
        // Todo lo que está dentro de /admin pide el PIN.
        path: 'admin',
        element: <AdminGate />,
        children: [
          { index: true, element: <AdminScreen /> },
          { path: 'productos', element: <AdminProductsScreen mode="edit" /> },
          { path: 'precios', element: <AdminProductsScreen mode="price" /> },
          { path: 'producto/nuevo', element: <ProductFormScreen /> },
          { path: 'producto/:productId', element: <ProductFormScreen /> },
          { path: 'precio/:productId', element: <PriceChangeScreen /> },
          { path: 'categorias', element: <CategoriesAdminScreen /> },
          { path: 'inactivos', element: <InactiveProductsScreen /> },
          { path: 'historial', element: <AdminHistoryScreen /> },
          { path: 'unidades', element: <UnitsScreen /> },
          { path: 'pin', element: <ChangePinScreen /> },
          { path: 'configuracion', element: <SettingsScreen /> },
          { path: 'copias', element: <BackupScreen /> },
        ],
      },
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
];
