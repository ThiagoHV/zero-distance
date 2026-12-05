const status = document.querySelector("#loading-message");
const timer = setTimeout(() => {
  if (status?.isConnected) status.textContent = "Ainda carregando… Em uma conexão lenta, o primeiro acesso pode demorar.";
}, 12000);
import("./main.js").catch(() => {
  if (status?.isConnected) {
    status.textContent = "Não foi possível baixar o jogo. Verifique sua conexão e tente novamente.";
    const retry = document.createElement("button");
    retry.textContent = "TENTAR NOVAMENTE";
    retry.addEventListener("click", () => location.reload());
    status.after(retry);
  }
}).finally(() => clearTimeout(timer));
if ("serviceWorker" in navigator && !new URLSearchParams(location.search).has("test")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
