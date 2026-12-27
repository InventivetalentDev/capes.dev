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
let popularRequest = null;

$("#cape-search-form").on("submit", e => {
    e.preventDefault();

    let player = $("#player-input").val();
    if (player.length < 1 || player.length > 36) return;

    $("#capes-container").empty();
    $(".message").hide();

    $("#message-loading").show();

    $.ajax("https://capes.dev/" + encodeURIComponent(player.trim()) + "?q=" + encodeURIComponent(player.trim()));
    loadCapes(player);
});

$(document).ready(() => {
    let url = new URL(location);

    let player;
    if (url.hash.length > 3) {
        player = url.hash.substr(1);
    } else if (url.pathname.length > 3) {
        player = url.pathname.substr(1);
    } else if (url.searchParams.has("query")) {
        player = url.searchParams.get("query");
    } else if (url.searchParams.has("q")) {
        player = url.searchParams.get("q");
    }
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

function loadPopularCapes(type, offset) {
    if (popularRequest) popularRequest.abort();
    popularType = type;
    markPopularType();

    let grid = $("#popular-grid").attr("aria-busy", true).toggleClass("replacing", offset === 0);
    let status = $("#popular-status").text("Loading " + type + " capes...");
    let more = $("#popular-more").text("Loading...").attr("aria-disabled", true);

    popularRequest = $.ajax("https://api.capes.dev/popular/" + encodeURIComponent(type), { data: { limit: POPULAR_PAGE_SIZE, offset } })
        .done(data => {
            popularRequest = null;
            grid.attr("aria-busy", false).removeClass("replacing");
            if (offset === 0) grid.empty();
            data.capes.forEach(cape => grid.append(createPopularCape(cape)));

            let count = grid.children().length;
            if (count === 0) {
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
            // Hiding the focused button would send keyboard users back to the top of the page
            if (isLastPage && more.is(":focus")) {
                let next = grid.children().get(Math.min(offset, count - 1));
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
            if (offset === 0) grid.empty();
            status.text("Couldn't load capes.");
            more.text(offset === 0 ? "Try again" : "Couldn't load more. Try again").attr("aria-disabled", false).show();
        });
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

function loadCapes(player) {
    if (popularRequest) popularRequest.abort();
    $("#popular-capes").hide();

    $(".username").text(player);
    $("#cape-load-link").attr("href", "https://api.capes.dev/load/" + player.trim())
    $("#api-load-info").hide();
    $("#player-avatar").hide();
    $.ajax("https://api.capes.dev/load/" + player.trim())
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

                    history.pushState({ player }, '', '/' + player);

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
            console.warn(err);
            $(".message").hide();
            if (err.status === 404) {
                $("#message-not-found").show();
            } else {
                $("#message-error").show();
            }
        })
}
