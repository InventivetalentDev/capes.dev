const TYPE_LINKS = {
    "minecraft": "https://minecraft.net",
    "optifine": "https://optifine.net",
    "minecraftcapes": "https://minecraftcapes.net",
    "labymod": "https://www.labymod.net",
    "5zig": "https://5zigreborn.eu/",
    "tlauncher": "https://tlauncher.org/",
    "skinmc": "https://skinmc.net/"
}

const NUMBER_FORMAT = new Intl.NumberFormat();

const POPULAR_PAGE_SIZE = 24;
let popularType = "minecraft";
let popularTotal = 0;
let popularRequest = null;
let capesRequest = null;

$("#cape-search-form").on("submit", e => {
    e.preventDefault();

    let player = $("#player-input").val().trim();
    if (player.length < 1 || player.length > 36) return;
    // Browsers resolve these as relative paths
    if (player === "." || player === "..") return;

    $.ajax("https://capes.dev/" + encodeURIComponent(player) + "?q=" + encodeURIComponent(player));
    // Searching for the same player again shouldn't need another click on back
    if (!isSamePlayer(player, getCurrentPlayer())) {
        history.pushState({ player }, "", "/" + encodeURIComponent(player));
    }
    loadCapes(player);
});

$(".home-link").on("click", e => {
    // Let the browser open new tabs and windows
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!getCurrentPlayer()) return;

    history.pushState(null, "", "/");
    showPopularCapes();
    // The clicked link may be hidden now
    $("#popular-title").trigger("focus");
});

$(window).on("popstate", () => {
    let player = getCurrentPlayer();
    $("#player-input").val(player || "");
    if (player) {
        loadCapes(player);
    } else {
        showPopularCapes();
    }
});

// The API ignores case and dashes as well
function isSamePlayer(a, b) {
    let normalize = player => player.replace(/-/g, "").toLowerCase();
    return !!a && !!b && normalize(a) === normalize(b);
}

function getCurrentPlayer() {
    if (history.state && history.state.player) return history.state.player;

    let url = new URL(location);
    if (url.hash.length > 3) return url.hash.substr(1);
    if (url.pathname.length > 1) return url.pathname.substr(1);
    return url.searchParams.get("query") || url.searchParams.get("q");
}

$(document).ready(() => {
    let player = getCurrentPlayer();
    if (player) {
        $("#player-input").val(player);
        loadCapes(player);
    } else {
        loadPopularCapes(popularType, 0);
    }

    $("#player-input").focus();

    $.ajax("https://api.capes.dev/stats")
        .done(data => {
            $("#cape-count").text(NUMBER_FORMAT.format(data.total));
            $("#player-count").text(NUMBER_FORMAT.format(data.players));
        });
})

$("#popular-types").on("click", "button", e => {
    let type = $(e.currentTarget).text();
    if (type !== popularType) loadPopularCapes(type, 0);
});

$("#popular-more").on("click", () => {
    if (popularRequest) return;
    loadPopularCapes(popularType, $("#popular-grid").children().length);
});

/**
 * @param reload replaces the loaded capes with a new copy that also has the next page
 */
function loadPopularCapes(type, offset, reload = false) {
    if (popularRequest) popularRequest.abort();
    popularType = type;
    markPopularType();

    let replacing = offset === 0;
    let grid = $("#popular-grid").attr("aria-busy", true).toggleClass("replacing", replacing);
    let status = $("#popular-status").text("Loading " + type + " capes...");
    let more = $("#popular-more").text("Loading...").attr("aria-disabled", true);

    let page = reload ? { limit: offset + POPULAR_PAGE_SIZE, offset: 0 } : { limit: POPULAR_PAGE_SIZE, offset };
    // A cached response could be from before the list changed
    popularRequest = $.ajax("https://api.capes.dev/popular/" + encodeURIComponent(type), { data: page, cache: !reload })
        .done(data => {
            popularRequest = null;
            // The list changed since the first page was loaded, so this page could skip or repeat capes
            if (!replacing && !reload && data.total !== popularTotal) {
                loadPopularCapes(type, offset, true);
                return;
            }
            popularTotal = data.total;

            grid.attr("aria-busy", false).removeClass("replacing");
            if (replacing || reload) grid.empty();
            data.capes.forEach(cape => grid.append(createPopularCape(cape)));

            let count = grid.children().length;
            if (Object.keys(data.types).length === 0) {
                $("#popular-capes").hide();
                return;
            }
            if ($("#popular-types").is(":empty")) {
                Object.keys(data.types).forEach(type => {
                    $('<button type="button" class="btn"></button>').text(type).appendTo("#popular-types");
                });
                markPopularType();
            }

            status.text("Showing " + NUMBER_FORMAT.format(count) + " of " + NUMBER_FORMAT.format(data.total) + " capes");
            let isLastPage = count >= data.total || data.capes.length === 0;
            // The new capes push the focused button off screen, or it gets hidden on the last page
            if (more.is(":focus")) {
                let next = grid.children().get(Math.min(offset, count - 1)) || $("#popular-title").get(0);
                next.tabIndex = -1;
                next.focus({ preventScroll: true });
            }
            more.text("Load more").attr("aria-disabled", false).toggle(!isLastPage);
            $("#popular-capes").show();
        })
        .fail(err => {
            if (err.statusText === "abort") return;
            console.warn(err);
            popularRequest = null;
            grid.attr("aria-busy", false).removeClass("replacing");
            if (replacing) grid.empty();
            status.text("Couldn't load capes.");
            more.text(replacing ? "Try again" : "Couldn't load. Try again").attr("aria-disabled", false).show();
        });
}

function showPopularCapes() {
    if (capesRequest) capesRequest.abort();
    clearCapes();
    $("#player-input").val("");
    $("#back-to-popular").hide();
    $("#popular-capes").show();

    // Still busy if a search interrupted it
    let grid = $("#popular-grid");
    if (grid.is(":empty") || grid.attr("aria-busy") === "true") {
        loadPopularCapes(popularType, grid.hasClass("replacing") ? 0 : grid.children().length);
    }
}

function markPopularType() {
    $("#popular-types button").each((i, button) => {
        let selected = $(button).text() === popularType;
        $(button).attr("aria-pressed", selected).toggleClass("teal darken-3", selected).toggleClass("grey darken-2", !selected);
    });
}

function createPopularCape(cape) {
    // loading has to be set before src, or the browser fetches the image right away
    let image = $("<img>")
        .attr("loading", "lazy")
        .attr("alt", cape.type + " cape")
        .css("image-rendering", cape.height < 100 ? "pixelated" : "")
        .attr("src", cape.animated ? cape.imageUrls.animated.front : cape.imageUrls.still.front);
    let players = $("<span></span>").text(NUMBER_FORMAT.format(cape.players) + (cape.players === 1 ? " player" : " players"));
    return $('<div class="popular-cape"></div>').append(image, players);
}

function clearCapes() {
    $("#capes-container").empty();
    $(".message").hide();
    $("#api-load-info").hide();
    $("#player-avatar").hide();
}

function loadCapes(player) {
    if (popularRequest) popularRequest.abort();
    if (capesRequest) capesRequest.abort();
    $("#popular-capes").hide();
    clearCapes();
    $("#back-to-popular").show();
    $("#message-loading").show();

    $(".username").text(player);
    $("#cape-load-link").attr("href", "https://api.capes.dev/load/" + player.trim())
    capesRequest = $.ajax("https://api.capes.dev/load/" + player.trim())
        .done(data => {
            console.log(data);
            $(".message").hide();

            let container = $("#capes-container");
            let count = 0;
            for (let key in data) {
                let cape = data[key];
                if (cape.exists) {
                    count++;
                    let alt = cape.playerName + '\'s ' + cape.type + ' cape';
                    let link = TYPE_LINKS.hasOwnProperty(cape.type) ? ('<a href="' + TYPE_LINKS[cape.type] + '" rel="nofollow" target="_blank">' + cape.type + '</a>') : cape.type;
                    container.append('<div class="col s6 m3 l2 cape">' +
                        '  <img src="' + (cape.animated ? cape.imageUrls.animated.front : cape.imageUrls.still.front) + '" alt="' + alt + '" title="' + alt + '" style="' + (cape.height < 100 ? "image-rendering: pixelated;" : "") + '">' +
                        '  <span class="cape-type">' + link + '</span>' +
                        '</div>');

                    $('#title').attr('content', player + "'s Minecraft capes - capes.dev - Minecraft Capes API, History & CDN")
                    $('#description').attr('content', player + "'s Minecraft capes | Minecraft Capes API, History & CDN");
                }
                $("#player-avatar").attr("src", "https://crafatar.com/avatars/" + cape.player + "?size=64").show();
            }
            if (count <= 0) {
                $("#message-no-capes").show();
            } else {
                $("#api-load-info").show();
            }
        })
        .fail(err => {
            if (err.statusText === "abort") return;
            console.warn(err);
            $(".message").hide();
            if (err.status === 404) {
                $("#message-not-found").show();
            } else {
                $("#message-error").show();
            }
        })
}
