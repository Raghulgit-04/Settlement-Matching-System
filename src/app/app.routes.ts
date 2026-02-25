import { Routes } from '@angular/router';

import { DashboardComponent } from './pages/dashboard/dashboard';
import { DatabaseComponent } from './pages/database/database';
import { ImportedComponent } from './pages/imported/imported';
import { DuplicatesComponent } from './pages/duplicates/duplicates';
export const routes: Routes = [
    { path: '', redirectTo: 'dashboard', pathMatch: 'full' },

    { path: 'dashboard', component: DashboardComponent },

    { path: 'database', component: DatabaseComponent },

    { path: 'imported', component: ImportedComponent },

    { path: 'duplicates', component: DuplicatesComponent },

    // Optional fallback (good practice)
    { path: '**', redirectTo: 'dashboard' }
];
;
