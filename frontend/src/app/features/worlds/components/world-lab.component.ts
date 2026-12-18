import { ChangeDetectionStrategy, Component, signal, output } from '@angular/core';
import { nextSmtpStep, smtpChoices, smtpSteps, smtpReplies, type SmtpStep } from '../domain/worlds';
@Component({
  selector:'app-world-lab',
  changeDetection:ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel world-lab">
      <div class="panel-heading"><div><span class="eyebrow">MAILMARMOT · INTERACTIVE LAB</span><h1>SMTP: Vom Client zum Server</h1></div><button class="link-button" type="button" (click)="back.emit()">← Zurück</button></div>
      <p>SMTP übermittelt eine E-Mail in einer Folge von Kommandos. Der Client stellt sich vor, definiert Absender und Empfänger und sendet dann den Inhalt. Diese Simulation führt keine Netzwerkverbindung aus.</p>
      <div class="smtp-map"><strong>Client</strong><span aria-hidden="true">⟶ {{history().length}} / {{steps.length}} ⟶</span><strong>MailMarmot</strong></div>
      <div class="terminal smtp-terminal" role="log" aria-label="SMTP-Dialog"><div class="term-line">220 mailmarmot ESMTP ready</div>
        @for (command of history(); track $index) { <div class="term-line"><span class="prompt">&gt;</span>{{command}}</div><div class="term-out">{{replies[$index]}}</div> }
      </div>
      <h2>Welches Kommando kommt als Nächstes?</h2>
      <div class="smtp-choices task-actions">
        @for (command of choices;track command) { <button type="button" (click)="choose(command)" [disabled]="history().includes(command) || history().length===steps.length">{{command}}</button> }
      </div>
      <p role="status" aria-live="polite">{{feedback()}}</p>
      @if (history().length===steps.length) {
        <div class="success">Simulation abgeschlossen! Das ist ein Übungserfolg, noch kein Kompetenznachweis.</div>
        <h2>Erkläre in eigenen Worten</h2>
        <label for="smtp-answer">Warum muss der Server den Empfänger kennen, bevor der Inhalt übertragen wird?</label>
        <textarea id="smtp-answer" rows="4" [value]="answer()" (input)="answer.set($any($event.target).value)" (paste)="blockPaste($event)" (drop)="blockPaste($event)" placeholder="Deine Begründung …"></textarea>
        <p class="small-note">Einfügen in diesem Übungsfeld ist deaktiviert. Keine sichere Prüfungsaufsicht. Antwort bleibt nur solange diese Seite geöffnet ist; eine KI-Beurteilung ist noch nicht angeschlossen.</p>
      }
      <button type="button" class="primary-button" (click)="reset()">Übung neu starten</button>
    </section>`
})
export class WorldLabComponent {
  readonly back=output<void>();
  readonly history=signal<readonly SmtpStep[]>([]);
  readonly feedback=signal('');
  readonly answer=signal('');
  readonly choices=smtpChoices;
  readonly steps=smtpSteps;
  readonly replies=smtpReplies;
  choose(command:SmtpStep):void { const r=nextSmtpStep(this.history(),command); this.history.set(r.history); this.feedback.set(r.valid?'Schritt akzeptiert.':'Überlege, welche Information der Server als Nächstes benötigt.'); }
  blockPaste(event:Event):void { event.preventDefault(); this.feedback.set('Formuliere die Antwort für diese Übung selbst.'); }
  reset():void { this.history.set([]); this.feedback.set(''); this.answer.set(''); }
}
