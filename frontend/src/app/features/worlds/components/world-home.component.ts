import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {Overview,WorkspaceTarget,taskLabels} from '../../identity/pages/learning-overview';
import { worldCards, type WorldAction } from '../domain/worlds';

@Component({
  selector: 'app-world-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './world-home.component.html',
  styleUrl: './world-home.component.css',
})
export class WorldHomeComponent {
  readonly displayName = input('');
  readonly demo = input(false);
  readonly mentor = input(false);
  readonly taskCount = input<number|null>(null);
  readonly reviewCount = input<number|null>(null);
  readonly overview=input<Overview|null>(null);
  readonly overviewLoading=input(false);
  readonly overviewError=input('');
  readonly openTask=output<WorkspaceTarget>();
  readonly openActivity=output<void>();
  readonly taskLabels=taskLabels;
  readonly action = output<WorldAction>();
  readonly cards = worldCards;
  go(action: WorldAction): void { this.action.emit(action); }
}
