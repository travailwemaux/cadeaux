// Configuration du projet Firebase en ligne (voir README, étape 4).
// Ces valeurs ne sont pas secrètes : la protection vient de firestore.rules.
const PRODUCTION = {
  apiKey: 'AIzaSyAUKlaGc1KI-92fJuq58uarFeCFbulo13I',
  authDomain: 'cadeaux-e421a.firebaseapp.com',
  projectId: 'cadeaux-e421a',
  appId: '1:707506253688:web:d03a0470a4b3a65085228d',
};

// Sur cet ordinateur, on travaille toujours avec les émulateurs.
const EMULATEURS = {
  apiKey: 'demo',
  authDomain: 'demo-cadeaux.firebaseapp.com',
  projectId: 'demo-cadeaux',
};

export function configuration(hostname) {
  const local = hostname === 'localhost' || hostname === '127.0.0.1';
  return { firebase: local ? EMULATEURS : PRODUCTION, emulateurs: local };
}
