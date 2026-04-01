import { Routes } from '@angular/router';
import { ChatPageComponent } from './features/chat/chat-page.component';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'chat' },
	{ path: 'chat', component: ChatPageComponent },
	{ path: 'admin', loadComponent: () => import('./features/admin/admin-page.component').then(m => m.AdminPageComponent) },
	{ path: '**', redirectTo: 'chat' }
];
