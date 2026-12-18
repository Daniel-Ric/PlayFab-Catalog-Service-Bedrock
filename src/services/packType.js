'use strict';

const labels = new Map([
    ['addon', 'Add-On'], ['mashup', 'Mash-up'], ['world', 'World'],
    ['resourcepack', 'Resource Pack'], ['skinpack', 'Skin Pack']
]);
const aliases = new Map();
for (const [kind, names] of Object.entries({
    addon: ['addon', 'addons', 'addonpack', 'behaviorpack'],
    mashup: ['mashup', 'mashuppack'],
    world: ['world', 'worldtemplate', 'adventureworld', 'survivalspawnworld', 'minigameworld'],
    resourcepack: ['resourcepack', 'texturepack'],
    skinpack: ['skinpack', 'hasskinpack', 'skin']
})) {
    for (const name of names) aliases.set(name, kind);
}

function packKind(value) {
    return aliases.get(String(value ?? '').trim().toLowerCase().replace(/^tag\./, '').replace(/[ _-]/g, ''));
}

function packIdentities(item) {
    const value = item?.DisplayProperties?.packIdentity ?? item?.DisplayProperties?.PackIdentity
        ?? item?.displayProperties?.packIdentity ?? item?.displayProperties?.PackIdentity
        ?? item?.packIdentity ?? item?.PackIdentity;
    return (Array.isArray(value) ? value : [value]).filter(entry => entry && typeof entry === 'object');
}

function classifyPackType(item) {
    const kinds = new Set();
    let hasIdentity = false;
    for (const source of [item, item?.rawItem]) {
        if (!source) continue;
        for (const tags of [source.Tags, source.tags]) {
            if (Array.isArray(tags)) for (const tag of tags) kinds.add(packKind(tag));
        }
        for (const pack of packIdentities(source)) {
            const type = pack.type || pack.Type;
            if (type) hasIdentity = true;
            kinds.add(packKind(type));
        }
    }
    if (kinds.has('addon')) return 'addon';
    if (kinds.has('mashup') || (kinds.has('world') && kinds.has('resourcepack'))) return 'mashup';
    if (kinds.has('world')) return 'world';
    if (kinds.has('resourcepack')) return 'resourcepack';
    if (hasIdentity && !kinds.has('skinpack')) return 'other';
    for (const source of [item, item?.rawItem]) {
        if (!source) continue;
        const dp = source.DisplayProperties || source.displayProperties || {};
        for (const field of [source.packType, source.PackType, source.packTypeName, source.contentKind,
            dp.contentKind, dp.packType, dp.packIdentityType, source.ContentType, source.contentType,
            source.Type, source.type]) {
            const kind = packKind(field);
            if (kind && kind !== 'skinpack') return kind;
            if (kind) kinds.add(kind);
        }
    }
    return kinds.has('skinpack') ? 'skinpack' : 'other';
}

function packTypeLabel(item) {
    return labels.get(classifyPackType(item));
}

module.exports = {classifyPackType, packTypeLabel, packKind, packIdentities};
