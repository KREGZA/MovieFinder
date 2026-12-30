// Cette fonction tourne sur le serveur Netlify : le visiteur ne voit pas la clé.

// Seules ces adresses TMDB sont autorisées (celles dont MovieFinder a besoin)
const AUTORISES = [
  /^\/genre\/(movie|tv)\/list$/,
  /^\/discover\/(movie|tv)$/,
  /^\/search\/multi$/,
  /^\/trending\/all\/week$/,
  /^\/(movie|tv)\/\d+\/watch\/providers$/,
];

// Seuls ces paramètres sont transmis à TMDB
const PARAMETRES = ["query", "with_genres", "sort_by", "vote_count.gte"];

export default async (requete) => {
  const recus = new URL(requete.url).searchParams;
  const chemin = recus.get("chemin") || "";

  if (!AUTORISES.some((regle) => regle.test(chemin))) {
    return Response.json({ erreur: "Requête non autorisée" }, { status: 403 });
  }

  // La clé vient des réglages Netlify, elle n'est écrite nulle part dans le code
  const query = new URLSearchParams({ api_key: process.env.TMDB_KEY, language: "fr-FR" });
  for (const nom of PARAMETRES) {
    if (recus.has(nom)) query.set(nom, recus.get(nom));
  }

  const reponse = await fetch(`https://api.themoviedb.org/3${chemin}?${query}`);
  return Response.json(await reponse.json(), { status: reponse.status });
};
