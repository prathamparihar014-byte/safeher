import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';
import { LayoutComponent } from './shared/components/layout.component';
import { LoginPageComponent } from './pages/login.page';
import { RegisterPageComponent } from './pages/register.page';
import { OnboardingPageComponent } from './pages/onboarding.page';
import { HomePageComponent } from './pages/home.page';
import { TrustedPageComponent } from './pages/trusted.page';
import { PairPageComponent } from './pages/pair.page';
import { ProfilePageComponent } from './pages/profile.page';
import { PublicTrackPageComponent } from './pages/public-track.page';
import { SafetyMapPageComponent } from './pages/safety-map.page';
import { ToolsPageComponent } from './pages/tools.page';
import { HistoryPageComponent } from './pages/history.page';
import { ResourcesPageComponent } from './pages/resources.page';
import { AdminPageComponent } from './pages/admin.page';

export const routes: Routes = [
  { path: 'onboarding', component: OnboardingPageComponent },
  { path: 'login', component: LoginPageComponent },
  { path: 'register', component: RegisterPageComponent },
  { path: 'track/:token', component: PublicTrackPageComponent },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', component: HomePageComponent },
      { path: 'trusted', component: TrustedPageComponent, canActivate: [roleGuard(['user'])] },
      { path: 'pair', component: PairPageComponent, canActivate: [roleGuard(['trusted'])] },
      { path: 'map', component: SafetyMapPageComponent },
      { path: 'tools', component: ToolsPageComponent },
      { path: 'history', component: HistoryPageComponent },
      { path: 'resources', component: ResourcesPageComponent },
      { path: 'profile', component: ProfilePageComponent },
      { path: 'admin', component: AdminPageComponent, canActivate: [roleGuard(['admin'])] },
    ],
  },
  { path: '**', redirectTo: '' },
];
