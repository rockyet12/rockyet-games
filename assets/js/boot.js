// Marca el documento como "JS disponible" antes del primer render para evitar
// parpadeos (FOUC) en los estados .reveal. Externalizado para poder usar una CSP
// estricta (script-src 'self') sin scripts inline en el HTML.
document.documentElement.classList.add("js");
