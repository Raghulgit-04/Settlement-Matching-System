import { Routes } from '@angular/router';

import { DashboardComponent } from './pages/dashboard/dashboard';
import { DatabaseComponent } from './pages/database/database';
import { ImportedComponent } from './pages/imported/imported';

export const routes: Routes = [
    { path: '', redirectTo: 'dashboard', pathMatch: 'full' },

    { path: 'dashboard', component: DashboardComponent },

    { path: 'database', component: DatabaseComponent },

    { path: 'imported', component: ImportedComponent },

    // Optional fallback (good practice)
    { path: '**', redirectTo: 'dashboard' }
];
;
