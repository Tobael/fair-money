---
mdx:
  format: mdx
slug: /guide/
title: Dokumentation zu Fair Money
sidebar_label: Einstieg
description: Teile Ausgaben, lerne die Technik kennen oder betreibe und entwickle Fair Money selbst.
---

import FeatureComparison from '@site/src/components/FeatureComparison';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

# Dokumentation zu Fair Money

Mit Fair Money teilt ihr Ausgaben auch offline. Eure Geräte speichern den signierten Verlauf und tauschen verschlüsselte Änderungen über ein Relay aus.

<a href={useDocusaurusContext().siteConfig.url}>Fair Money öffnen</a> · [Was ist neu?](changelog.md)

## Ein gemeinsames Wochenende

Du bezahlst die Unterkunft für drei. Ein Freund tritt erst später bei und sieht seinen Anteil sofort. Unterwegs erfasst ihr weitere Ausgaben offline. Nach dem Abgleich seht ihr, wer wem wie viel schuldet.

1. [Gruppe erstellen](flows/01-group-creation.md) und Teilnehmer hinzufügen.
2. [Einladen und beitreten](flows/02-invitation-join.md) über einen persönlichen Link oder einen Gruppenlink.
3. [Ausgaben und Ausgleich](flows/03-adding-expense.md) erfassen, Belege scannen und Kosten aufteilen.
4. [Offline arbeiten und synchronisieren](flows/04-synchronization.md), auch wenn ein Teil des Verlaufs fehlt.
5. [Mehrere Geräte nutzen](design/11-multi-device-sync.md) und die eigene Identität mit allen Gruppen übertragen.

## Was unterscheidet Fair Money von anderen Apps? {#comparison}

<FeatureComparison/>

### Quellen zum Vergleich {#comparison-sources}

Ein **?** bedeutet, dass die geprüften Quellen die Funktion nicht eindeutig belegen. Verglichen werden die genannten Versionen, einschließlich Splitwise Pro.

- **Fair Money** · [Verschlüsselung und Verlauf](security.mdx) · [Eigenes Relay](relay-self-hosting.md) · [Belegscan, Umrechnung und PDF](flows/03-adding-expense.md)
- **Splitwise Pro** · [Konto](https://www.splitwise.com/privacy) · [Offline-Nutzung](https://www.splitwise.com/) · [Belegscan und Umrechnung](https://www.splitwise.com/pro) · [Salden je Währung](https://feedback.splitwise.com/forums/162446-general/suggestions/3323194-currency-conversion)
- **Splid** · [Anmeldung, Offline-Nutzung, PDF und Umrechnung](https://apps.apple.com/us/app/splid-split-group-bills/id991473495)
- **Tricount** · [Einstieg und Zahlungsanfragen](https://tricount.com/en-us/) · [Offline-Nutzung](https://www.tricount.com/documents/terms-conditions) · [Umrechnung in die Gruppenwährung](https://help.tricount.com/articles/how-can-i-manage-my-tricounts-and-expenses)

## Wie die App funktioniert

Die [Entwurfsgrundsätze](design/00-overview.md) führen dich durch Architektur, Datenmodell, Schlüssel und Synchronisierung. Die [Protokollspezifikation](protocol/v3/README.md) enthält Formate und Testvektoren.

## Betrieb und Entwicklung

- [Eigenes Relay betreiben](relay-self-hosting.md), Zugang absichern und Speicher begrenzen.
- [Lokal entwickeln und Tests ausführen](development.md).
- In der Referenz findest du die [Spezifikation](protocol/v3/README.md), Tests, technische Entscheidungen und Anleitungen zur Identitätssicherung.

## Projektstand

Mit [Fair Money 1.1.1](changelog.md) kannst du deine v3-Identität, Gruppen und Sicherungen weiterverwenden. Hast du die App zuletzt vor der Umstellung auf Protokoll v3 am 27. Dezember 2026 verwendet, erstelle eine neue Identität und neue Gruppen oder importiere eine v3-Sicherung.

Fair Money läuft im Browser und als installierbare PWA unter iOS, Android und auf dem Desktop. Der lokale Verlauf bleibt offline verfügbar. Eine unabhängige Prüfung der Kryptografie und des Protokolls steht noch aus. Sieh dir an, [wie Fair Money eine Ausgabe schützt](security.mdx), oder lies die [Änderungsübersicht](changelog.md).
