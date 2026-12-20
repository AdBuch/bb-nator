package ch.bbnator.learning.domain;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Reference IDs and original short navigation labels, not the official performance-goal catalogue. */
public final class BivoReferenceIndex {
    private BivoReferenceIndex() {}
    public static final String VERSION = "BiVo-2021 / 2020-11-19";
    public static final String SOURCE = "https://www.becc.admin.ch/becc/public/bvz/beruf/download/10475";
    public static final String SOURCE_INDEX = "https://www.ict-berufsbildung.ch/services/download-center";
    public record Goal(String code, String area, String label) {}
    public static final List<Goal> GOALS = List.of(
        new Goal("a1","A","Bedarf klären"),
        new Goal("a2","A","Projektvorgehen wählen"),
        new Goal("a3","A","Technologien recherchieren"),
        new Goal("a4","A","Arbeit planen"),
        new Goal("a5","A","Lösungsoptionen darstellen"),
        new Goal("a6","A","Projektverlauf überprüfen"),
        new Goal("a7","A","Abnahme und Abschluss"),
        new Goal("b1","B","Arbeitsumgebung vorbereiten"),
        new Goal("b2","B","Supportfälle bearbeiten"),
        new Goal("b3","B","Zu Datenschutz beraten"),
        new Goal("b4","B","Geschäftliche Abläufe verstehen"),
        new Goal("c1","C","Daten konzipieren"),
        new Goal("c2","C","Datenhaltung realisieren"),
        new Goal("c3","C","Daten schützen"),
        new Goal("c4","C","Daten auswerten"),
        new Goal("g1","G","Anforderungen erfassen"),
        new Goal("g2","G","UI-Entwurf prüfen"),
        new Goal("g3","G","App-Sicherheitsrisiken beurteilen"),
        new Goal("g4","G","Architekturvarianten ausarbeiten"),
        new Goal("g5","G","Software realisieren"),
        new Goal("g6","G","Softwarequalität überprüfen"),
        new Goal("h1","H","Deployment-Plattform wählen"),
        new Goal("h2","H","Release-Ablauf gestalten"),
        new Goal("h3","H","Release durchführen"),
        new Goal("h4","H","Betriebsprobleme erkennen und lösen")
    );
    public static final Set<String> CODES = GOALS.stream().map(Goal::code).collect(Collectors.toUnmodifiableSet());
    public static final Set<String> PROJECTS = Set.of("MAILMARMOT","AI_LAB","OTHER");
}
