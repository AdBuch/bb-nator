import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { PreviewWorld } from '../domain/worlds';
@Component({
 selector:'app-world-preview', changeDetection:ChangeDetectionStrategy.OnPush,
 template: `
  <section class="panel">
    <div class="panel-heading"><span class="eyebrow">LERNWELT · VORSCHAU</span><button type="button" class="link-button" (click)="back.emit()">← Zurück</button></div>
    @if (world()==='ai') {
      <h1>AI Engineering Lab</h1><p>Kursübersicht. Die Integration des vorhandenen Learn-AI-Kurses ist noch nicht abgeschlossen. Keine externe KI-Anfrage wird ausgelöst.</p>
      <div class="world-course-grid">
        @for (unit of units;track unit.title) { <article class="panel"><span class="eyebrow">{{unit.kind}}</span><h2>{{unit.title}}</h2><p>{{unit.description}}</p></article> }
      </div>
      <p><a href="https://github.com/AdBuch/learn-ai" target="_blank" rel="noopener noreferrer">Bestehenden Learn-AI-Kurs im Repository ansehen ↗</a></p>
    } @else {
      <h1>Dev Journal · Content Studio</h1><p>Gestalte deine Lerndokumentation als Lernbeitrag. Dies ist eine Strukturvorschau, noch kein persönliches Journal und keine Speicherung.</p>
      <div class="world-course-grid"><article class="panel"><h2>Discover</h2><p>Was hast du heute erforscht oder umgesetzt?</p></article><article class="panel"><h2>Explain</h2><p>Warum funktioniert deine Lösung? Was war schwierig?</p></article><article class="panel"><h2>Reflect</h2><p>Was würdest du anders machen? Welche Frage ist offen?</p></article></div>
      <p>Rich-Text, Bilder, geschützte Entwürfe, Lernnachweise und AI-Schreibfeedback folgen nach dem Berechtigungs- und Datenschutz-Gate.</p>
    }
  </section>`
})
export class WorldPreviewComponent {
 readonly world=input.required<PreviewWorld>();
 readonly back=output<void>();
 readonly units=[{kind:'10 LEKTIONEN',title:'Fundamentals',description:'Transformer, Embeddings, RAG, Training und Evaluation.'},{kind:'8 LEKTIONEN',title:'Applied AI',description:'Prompting, Structured Output, Retrieval und sichere Agents.'},{kind:'6 LABS',title:'Interactive Labs',description:'Sampling, Cosine Similarity, Retrieval und Metriken.'}];
}
