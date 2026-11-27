// La page d'accueil s'affiche une fois à chaque lancement de l'app (la variable repart à zéro au rechargement).
let welcomed = false;
export const isWelcomed = () => welcomed;
export const markWelcomed = () => {
  welcomed = true;
};
