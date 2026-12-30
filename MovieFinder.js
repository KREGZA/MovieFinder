// ===== Réglages =====
const PAYS = "FR";                  // pays pour le streaming ("SN" pour le Sénégal)
const URL_API = "/.netlify/functions/tmdb"; // notre fonction, qui garde la clé
const URL_IMAGE = "https://image.tmdb.org/t/p/w200";

// ===== Éléments de la page =====
const choixType = document.getElementById("type");
const choixGenre = document.getElementById("genre");
const champTitre = document.getElementById("titre");
const resultats = document.getElementById("resultats");

// ===== Appel à TMDB (utilisé par toutes les fonctions) =====
async function appelTMDB(chemin, parametres = {}) {
  // URLSearchParams construit la partie "?cle=valeur&..." de l'adresse
  const query = new URLSearchParams({ chemin, ...parametres });
  const reponse = await fetch(`${URL_API}?${query}`);
  if (!reponse.ok) throw new Error("Erreur TMDB " + reponse.status);
  return reponse.json();
}

// ===== Liste des genres (change selon Films ou Séries) =====
async function chargerGenres() {
  try {
    const donnees = await appelTMDB(`/genre/${choixType.value}/list`);
    choixGenre.innerHTML = ""; // on vide l'ancienne liste
    for (const genre of donnees.genres) {
      // new Option(texte affiché, valeur)
      choixGenre.add(new Option(genre.name, genre.id));
    }
  } catch (erreur) {
    afficherMessage("Impossible de charger les genres. Vérifie la clé TMDB_KEY sur Netlify.");
    console.error(erreur);
  }
}

// ===== Recherche par genre =====
async function chercherParGenre() {
  const type = choixType.value;
  afficherMessage("Chargement...");
  try {
    const donnees = await appelTMDB(`/discover/${type}`, {
      with_genres: choixGenre.value,
      sort_by: "vote_average.desc",
      "vote_count.gte": 500, // évite les titres notés 10/10 par 3 personnes
    });
    await afficherResultats(donnees.results.slice(0, 10), type);
  } catch (erreur) {
    afficherMessage("La recherche a échoué.");
    console.error(erreur);
  }
}

// ===== Recherche par titre =====
async function chercherParTitre() {
  const titre = champTitre.value.trim();
  if (titre === "") {
    afficherMessage("Écris d'abord un titre.");
    return;
  }
  afficherMessage("Chargement...");
  try {
    const donnees = await appelTMDB("/search/multi", { query: titre });
    // "multi" renvoie aussi des acteurs : on garde films et séries
    const liste = donnees.results.filter(
      (r) => r.media_type === "movie" || r.media_type === "tv"
    );
    await afficherResultats(liste.slice(0, 5));
  } catch (erreur) {
    afficherMessage("La recherche a échoué.");
    console.error(erreur);
  }
}

// ===== Où regarder ? =====
async function chercherPlateformes(id, type) {
  try {
    const donnees = await appelTMDB(`/${type}/${id}/watch/providers`);
    // "flatrate" = inclus dans un abonnement
    const abonnements = donnees.results[PAYS]?.flatrate ?? [];
    return abonnements.map((p) => p.provider_name).join(", ") || "Aucun abonnement trouvé";
  } catch {
    return "Information indisponible";
  }
}

// ===== Affichage =====
function afficherMessage(texte) {
  resultats.textContent = texte;
}

// Crée une balise avec du texte (textContent évite l'injection de code)
function creer(balise, texte, classe) {
  const element = document.createElement(balise);
  element.textContent = texte;
  if (classe) element.className = classe;
  return element;
}

async function afficherResultats(liste, typeParDefaut) {
  if (liste.length === 0) {
    afficherMessage("Aucun résultat.");
    return;
  }
  // Promise.all : on demande toutes les plateformes en même temps
  const cartes = await Promise.all(
    liste.map(async (oeuvre) => {
      const type = oeuvre.media_type || typeParDefaut;
      const plateformes = await chercherPlateformes(oeuvre.id, type);

      const carte = creer("article", "", "carte");
      // Les films ont "title", les séries ont "name"
      const nom = oeuvre.title || oeuvre.name;

      if (oeuvre.poster_path) {
        const image = document.createElement("img");
        image.src = URL_IMAGE + oeuvre.poster_path;
        image.alt = "Affiche de " + nom;
        carte.appendChild(image);
      }

      const infos = document.createElement("div");
      infos.append(
        creer("h3", nom),
        creer("p", `⭐ ${oeuvre.vote_average.toFixed(1)}/10 (${oeuvre.vote_count} votes)`, "note"),
        creer("p", "📺 " + plateformes, "plateformes"),
        creer("p", oeuvre.overview || "Pas de synopsis en français.")
      );
      carte.appendChild(infos);
      return carte;
    })
  );
  resultats.replaceChildren(...cartes);
}

// ===== Tendances (les propositions en bas) =====
async function chargerTendances() {
  try {
    const donnees = await appelTMDB("/trending/all/week");
    const liste = donnees.results.filter((r) => r.poster_path).slice(0, 10);

    for (const oeuvre of liste) {
      const nom = oeuvre.title || oeuvre.name;
      const bouton = creer("button", "", "affiche");
      const image = document.createElement("img");
      image.src = URL_IMAGE + oeuvre.poster_path;
      image.alt = "";
      bouton.append(image, creer("span", nom));
      // Un clic affiche la fiche complète et remonte jusqu'à elle
      bouton.addEventListener("click", async () => {
        await afficherResultats([oeuvre]);
        resultats.scrollIntoView({ behavior: "smooth" });
      });
      document.getElementById("suggestions").appendChild(bouton);
    }
  } catch (erreur) {
    document.getElementById("tendances").hidden = true;
    console.error(erreur);
  }
}

// ===== Thème clair / sombre =====
const btnTheme = document.getElementById("btnTheme");

function appliquerTheme(theme) {
  document.documentElement.dataset.theme = theme; // le CSS lit data-theme
  btnTheme.textContent = theme === "clair" ? "🌙 Thème sombre" : "☀️ Thème clair";
}

// localStorage garde le choix après fermeture de la page
appliquerTheme(localStorage.getItem("theme") || "sombre");

btnTheme.addEventListener("click", () => {
  const nouveau = document.documentElement.dataset.theme === "clair" ? "sombre" : "clair";
  localStorage.setItem("theme", nouveau);
  appliquerTheme(nouveau);
});

// ===== Événements =====
choixType.addEventListener("change", chargerGenres);
document.getElementById("btnGenre").addEventListener("click", chercherParGenre);
document.getElementById("btnTitre").addEventListener("click", chercherParTitre);
champTitre.addEventListener("keydown", (e) => {
  if (e.key === "Enter") chercherParTitre();
});

chargerGenres(); // au démarrage
chargerTendances();