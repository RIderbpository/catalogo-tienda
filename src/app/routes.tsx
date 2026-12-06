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
      { path: 'buscar', element: <SearchScreen /> },
      { path: 'calculadora', element: <CalculatorScreen /> },
      { path: 'favoritos', element: <FavoritesScreen /> },
      { path: 'admin', element: <AdminScreen /> },
      { path: 'admin/configuracion', element: <SettingsScreen /> },
      { path: 'admin/copias', element: <BackupScreen /> },
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
];
