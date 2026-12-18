"use strict";

const roles = new Map([
    ["thumbnail", "Thumbnail"], ["screenshot", "Screenshot"], ["hero", "Hero"],
    ["panorama", "Panorama"], ["keyart", "KeyArt"], ["packicon", "PackIcon"], ["banner", "Banner"]
]);

function catalogImages(item) {
    return Array.isArray(item?.Images) ? item.Images : Array.isArray(item?.images) ? item.images : [];
}

function knownRole(value) {
    return roles.get(value.trim().toLowerCase().replace(/_\d+$/, "").replace(/[-_ ]/g, ""));
}

function imageRole(image) {
    const tag = String(image?.Tag || image?.tag || "");
    const type = String(image?.Type || image?.type || "");
    return knownRole(tag) || knownRole(type) || type
        || (String(image?.Group || image?.group).toLowerCase() === "screenshots" ? "Screenshot" : tag);
}

function imageUrl(image) {
    const url = image?.Url || image?.url;
    return typeof url === "string" && url.trim() ? url : null;
}

function transformImages(item) {
    const thumbnails = [];
    const others = [];
    for (const img of catalogImages(item)) {
        if (!img || typeof img !== "object") continue;
        const image = {
            Id: img.Id ?? img.id,
            Tag: img.Tag ?? img.tag,
            Type: imageRole(img),
            Url: img.Url ?? img.url
        };
        if (image.Type === "Thumbnail") thumbnails.push(image);
        else others.push(image);
    }
    return [...thumbnails, ...others];
}

function preferredImage(item, priority) {
    let best = null;
    let rank = priority.length;
    for (const image of catalogImages(item)) {
        if (!imageUrl(image)) continue;
        const index = priority.indexOf(imageRole(image));
        if (index === 0) return image;
        if (!best) best = image;
        if (index > 0 && index < rank) {
            best = image;
            rank = index;
        }
    }
    return best;
}

function thumbnailImage(item) {
    return preferredImage(item, ["Thumbnail"]);
}

function thumbnailUrl(item) {
    return imageUrl(thumbnailImage(item));
}

function heroUrl(item) {
    return imageUrl(preferredImage(item, ["Hero", "KeyArt", "Panorama", "Screenshot", "Thumbnail"]));
}

module.exports = {catalogImages, imageRole, imageUrl, transformImages, thumbnailImage, thumbnailUrl, heroUrl};
