// The founder section: tap the round photo to see it full size, and Nimit's song comes up in Spotify's own
// player (plays legally). Spotify's scripted player needs eval, which the site's security policy refuses, so
// this is the plain embed; it starts on its own where the browser allows, otherwise one tap on its play button.
(() => {
  const pfp = document.querySelector("[data-pfp]");
  const box = document.querySelector("[data-photo-box]");
  const song = document.querySelector("[data-song]");
  if (!pfp || !box || !song) return;
  const EMBED = "https://open.spotify.com/embed/track/4ZPdLEztrlZqbJkgHNw54L?utm_source=generator&theme=0&autoplay=1";

  pfp.addEventListener("click", () => {
    box.showModal();
    if (song.hidden) {
      const f = document.createElement("iframe");
      f.src = EMBED;
      f.width = "100%";
      f.height = "80";
      f.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
      f.loading = "eager";
      f.title = "Nimit's song on Spotify";
      f.style.border = "0";
      song.querySelector("#song-player").append(f);
      song.hidden = false;
      document.dispatchEvent(new Event("elsewhere-hold"));
    }
  });
  // Tapping outside the photo closes it; the song stays in the small player.
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
})();
