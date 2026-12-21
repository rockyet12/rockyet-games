// Configuración central del sitio (comentarios en español, copy visible en inglés).
// Dejá vacío lo que todavía no exista: la UI muestra "Coming soon" sin romperse
// (los CTA quedan sin href, no clickeables y fuera del tab order).
window.ROCKYET = {
  studio: {
    name: "Rockyet Games",
    siteUrl: "https://rockyet12.github.io/rockyet-games/",
  },
  links: {
    game: "", // Experiencia de Fling Ranch en Roblox (cuando se publique) -> "Play on Roblox"
    group: "", // Comunidad de Roblox (roblox.com/communities/<id>)
    discord: "",
    tiktok: "",
    instagram: "",
    youtube: "",
    waitlist: "", // Formulario de lista de espera / playtest (https://..., Formspree, Google Form...)
    email: "", // Correo de contacto para prensa o dudas (se usa como mailto; también cubre el CTA de waitlist)
  },
};
