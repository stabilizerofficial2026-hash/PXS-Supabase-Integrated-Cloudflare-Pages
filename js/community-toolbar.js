// Community toolbar: client-side search over loaded posts and a share link per post.
(() => {
  const search = document.getElementById("cmSearch");
  const feed = document.getElementById("communityFeed");
  if (!search || !feed) return;
  const applyFilter = () => {
    const query = search.value.trim().toLocaleLowerCase();
    feed.querySelectorAll(".hub-post").forEach(post => {
      post.hidden = Boolean(query) && !post.textContent.toLocaleLowerCase().includes(query);
    });
  };
  const addShareButtons = () => {
    feed.querySelectorAll(".hub-post").forEach(post => {
      const row = post.querySelector(".hub-like-row");
      if (!row || row.querySelector(".cm-share")) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cm-share";
      button.textContent = "Share";
      button.addEventListener("click", async () => {
        const url = location.origin + location.pathname + "#post-" + post.dataset.postId;
        try {
          if (navigator.share) await navigator.share({ url, title: "PXS Community post" });
          else await navigator.clipboard.writeText(url);
          button.textContent = "Link copied";
        } catch (error) {
          if (error && error.name === "AbortError") return;
          button.textContent = "Share";
        }
      });
      row.append(button);
    });
  };
  search.addEventListener("input", applyFilter);
  new MutationObserver(() => { addShareButtons(); applyFilter(); }).observe(feed, { childList: true });
})();
