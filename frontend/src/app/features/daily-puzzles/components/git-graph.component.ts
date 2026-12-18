import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GraphLayout } from '../domain/git/git-graph';

const ROW = 30;
const LANE = 18;
const PAD = 14;
const COLORS = ['#266cf1', '#0f9d76', '#d9480f', '#8e44ad', '#c2185b', '#00838f', '#6d4c41'];

@Component({
  selector: 'app-git-graph',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="graph" [attr.aria-label]="label()">
      <figcaption>{{ title() }}</figcaption>
      @if (layout().nodes.length) {
        <div class="graph-scroll">
          <svg [attr.width]="width()" [attr.height]="height()" [attr.viewBox]="'0 0 ' + width() + ' ' + height()" role="img" [attr.aria-label]="label()">
            @for (e of paths(); track e.key) {
              <path [attr.d]="e.d" [attr.stroke]="e.color" fill="none" stroke-width="2" />
            }
            @for (n of points(); track n.id) {
              <g>
                <circle [attr.cx]="n.x" [attr.cy]="n.y" r="6" [attr.fill]="n.head ? '#ffc94d' : n.color" [attr.stroke]="n.color" stroke-width="2" />
                <text [attr.x]="textX()" [attr.y]="n.y + 4" class="msg"><tspan class="hash">{{ n.id }}</tspan>@for (r of n.refs; track r) {<tspan class="ref" [class.head]="r.startsWith('HEAD')" [class.tag]="r.startsWith('tag:')" [class.remote]="r.startsWith('origin/')" dx="6">{{ r }}</tspan>}<tspan dx="8">{{ n.message }}</tspan></text>
              </g>
            }
          </svg>
        </div>
      } @else {
        <p class="graph-empty">Noch keine Commits.</p>
      }
    </figure>
  `,
})
export class GitGraphComponent {
  readonly layout = input.required<GraphLayout>();
  readonly title = input('Graph');

  readonly label = computed(() => `${this.title()}: ${this.layout().nodes.length} Commits. ` +
    this.layout().nodes.filter(n => n.refs.length).map(n => `${n.refs.join(', ')} bei "${n.message}"`).join('; '));
  readonly textX = computed(() => PAD + this.layout().lanes * LANE + 8);
  readonly width = computed(() => this.textX() + 520);
  readonly height = computed(() => PAD * 2 + Math.max(1, this.layout().nodes.length) * ROW - ROW + 12);

  readonly points = computed(() => this.layout().nodes.map(n => {
    return { ...n, x: PAD + n.lane * LANE, y: PAD + n.row * ROW, color: COLORS[n.lane % COLORS.length] };
  }));

  readonly paths = computed(() => this.layout().edges.map(e => {
    const x1 = PAD + e.x1 * LANE, y1 = PAD + e.y1 * ROW, x2 = PAD + e.x2 * LANE, y2 = PAD + e.y2 * ROW;
    const color = COLORS[(e.x1 === e.x2 ? e.x1 : Math.max(e.x1, e.x2)) % COLORS.length];
    const d = x1 === x2
      ? `M${x1} ${y1} L${x2} ${y2}`
      : x1 < x2
        ? `M${x1} ${y1} C${x1} ${y1 + ROW * 0.6} ${x2} ${y1 + ROW * 0.4} ${x2} ${y1 + ROW} L${x2} ${y2}`
        : `M${x1} ${y1} L${x1} ${y2 - ROW} C${x1} ${y2 - ROW * 0.4} ${x2} ${y2 - ROW * 0.6} ${x2} ${y2}`;
    return { key: `${e.from}-${e.to}`, d, color };
  }));
}
