# Phase 04 — Harmonisation Light et Dark

**État : en cours — 70 %**

## Corrections réalisées

- `src/context/ThemeContext.tsx` est devenu un adaptateur vers le fournisseur unique `src/theme/theme.tsx`; il ne calcule plus une palette système séparée.
- `src/components/ThemedCard.tsx` lit désormais les couleurs, rayons et ombres du fournisseur global, au lieu de son propre contexte Light/Dark.
- La préférence persistée Light/Dark et le repli automatique sur le thème système restent gérés par le fournisseur principal; la déconnexion ne l’efface pas.

## Fichiers modifiés

- `src/context/ThemeContext.tsx`
- `src/components/ThemedCard.tsx`

## Vérifications

- `npx tsc --noEmit` réussi.
- `npx expo config --type public` réussi.
- Pas d’appareils iOS/Android ou captures Light/Dark disponibles pour valider chaque écran.

## Restant

- Vérifier sur appareil le démarrage à froid, le thème système, le choix manuel, la persistance après déconnexion/redémarrage et l’échec de lecture AsyncStorage.
- Revoir tous les composants et écrans en Dark; les éléments visuels codés en dur sont encore à migrer (voir Phase 03).

**La Phase 04 n’est pas terminée tant que la validation sur appareils n’a pas été faite.**
