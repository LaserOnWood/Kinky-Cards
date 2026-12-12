# Kinky-Cards

## Installer l’application

Le projet est configuré comme une PWA : manifeste, icônes d’application, captures mobile et ordinateur, bouton d’installation sur les navigateurs compatibles et service worker hors ligne. Pour proposer l’installation sur les appareils compatibles, hébergez le site en HTTPS (par exemple avec GitHub Pages), puis ouvrez son adresse publique.

- **Android, Chrome/Edge et ordinateurs compatibles** : utilisez le bouton **Installer** lorsqu’il apparaît, ou l’option d’installation du menu du navigateur.
- **iPhone et iPad** : ouvrez le site dans Safari, touchez **Partager**, puis **Sur l’écran d’accueil**.

Les captures utilisées par le manifeste se trouvent dans `screenshots/`. Le service worker met en cache l’application et ses données après la première visite.
