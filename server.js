const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname)));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

const rooms = {};
const RITUALIST_ROLE = 'Ritüelci';
const EXECUTIONER_ROLE = 'Cellat';
const PARASITE_ROLE = 'Parazit Yiğit';
const EZICI_PATRON_ROLE = 'Ezici Patron';
const AZIZ_ROLE = 'Aziz Köylü';
const EZICI_PATRON_MAX_STAGE = 5;

const ROLE_CATEGORIES = {
    town: {
        'Koruma Köylüleri': ['Doktor', 'Melek', 'Uyutucu', 'Tuzakçı Köylü'],
        'Silahlı Köylüler': ['Vigilante', 'Şerif', 'Başkan', 'Düzenbaz Köylü', 'Avcı Köylü', AZIZ_ROLE],
        'Araştırmacı Köylüler': ['Ayakçı', 'Gözcü', 'Medyum', 'Casus', 'Kahin Köylü', 'Astral', 'Dedektif']
    },
    hain: {
        'Silahlı Hainler': ['Gizleyici', 'Ninja Hain', 'Kayıp Hain', 'Tetikçi Hain'],
        'Destekçi Hainler': ['Suikastçi', 'Karıştırıcı Hain', 'Gölge Ajanı', 'Temizlikçi Hain', 'Susturucu', 'Necromancer', 'Büyücü Hain', 'Duyucu Hain'],
        'Hain Köylü': ['Hain Köylü']
    },
    neutral: {
        'Silahlı Tarafsızlar': ['Kundakçı', 'Seri Katil', EZICI_PATRON_ROLE],
        'Normal Tarafsızlar': ['Jester', 'Hırsız', 'Müttefik', 'Taşıyıcı (Hastalıklı)', RITUALIST_ROLE, EXECUTIONER_ROLE, PARASITE_ROLE]
    },
    cult: {
        'Tarikat Takımı': ['Tarikat Lideri', 'Araya Sızan']
    }
};

const MIXER_HAIN_ROLE = 'Karıştırıcı Hain';
const CLEANER_ROLE = 'Temizlikçi Hain';
const ARAYA_SIZAN_ROLE = 'Araya Sızan';
const CULT_LEADER_ROLE = 'Tarikat Lideri';
const CULT_ROLE_NAMES = Object.values(ROLE_CATEGORIES.cult).flat();
const TRIGGER_HAIN_ROLE = 'Tetikçi Hain';
const ROLE_TRAITS = {
    'Kundakçı': { automaticShield: true },
    [RITUALIST_ROLE]: { automaticShield: true }
};
const ALL_HAIN_ROLES = ['Gizleyici', 'Düz Hain', MIXER_HAIN_ROLE, 'Suikastçi', 'Gölge Ajanı', CLEANER_ROLE, 'Susturucu', TRIGGER_HAIN_ROLE, 'Necromancer', 'Büyücü Hain', 'Duyucu Hain', 'Ninja Hain', 'Kayıp Hain', ARAYA_SIZAN_ROLE];
const NECROMANCER_SOURCE_ROLES = ['Doktor', 'Uyutucu', 'Tuzakçı Köylü', 'Vigilante', 'Düzenbaz Köylü', 'Ayakçı', 'Gözcü', 'Kahin Köylü', 'Ninja Hain', 'Kayıp Hain', 'Gölge Ajanı', 'Susturucu', 'Seri Katil'];
const ASTRAL_SOURCE_ROLES = ['Doktor', 'Uyutucu', 'Tuzakçı Köylü', 'Vigilante', 'Düzenbaz Köylü', 'Ayakçı', 'Gözcü', 'Kahin Köylü', 'Dedektif', AZIZ_ROLE];
const LOST_HAIN_ROLE = 'Kayıp Hain';
const HAIN_KOYLU_ROLE = 'Hain Köylü';
const CARRIER_ROLE = 'Taşıyıcı (Hastalıklı)';
const isHainPlayer = player => Boolean(player && (player.role === ARAYA_SIZAN_ROLE || (!player.isCult && (player.isHain || ALL_HAIN_ROLES.includes(player.role)))));
const isCultPlayer = player => Boolean(player && player.isCult);
const isCountedHain = player => Boolean(isHainPlayer(player) && ![LOST_HAIN_ROLE, ARAYA_SIZAN_ROLE].includes(player.role));
const NON_VISITING_ROLES = ['Düz Köylü', 'Medyum', 'Casus', 'Başkan', 'Hırsız', 'Jester', EXECUTIONER_ROLE];
const NEUTRAL_ROLES = ['Kundakçı', 'Seri Katil', EZICI_PATRON_ROLE, 'Jester', 'Hırsız', 'Müttefik', CARRIER_ROLE, RITUALIST_ROLE, EXECUTIONER_ROLE, PARASITE_ROLE];

const roleNames = group => Object.values(group).flat();
const TOWN_ROLES = ['Düz Köylü', ...roleNames(ROLE_CATEGORIES.town)];
const ALL_TOWN_ROLE_POOL = [...new Set(TOWN_ROLES.filter(role => role !== 'Düz Köylü'))];
const HAIN_ROLE_POOL = [...new Set([
    ...roleNames(ROLE_CATEGORIES.hain).filter(role => role !== HAIN_KOYLU_ROLE),
    'Düz Hain'
].filter(role => role !== 'Düz Hain'))];
const NEUTRAL_ROLE_POOL = [...new Set(roleNames(ROLE_CATEGORIES.neutral))];
const ALL_RANDOM_ROLE_POOL = [...new Set([
    ...ALL_TOWN_ROLE_POOL,
    ...HAIN_ROLE_POOL,
    ...NEUTRAL_ROLE_POOL
].filter(role => role !== HAIN_KOYLU_ROLE))];
const CONFIGURABLE_ROLE_NAMES = [
    ...roleNames(ROLE_CATEGORIES.town),
    ...roleNames(ROLE_CATEGORIES.hain).filter(role => role !== HAIN_KOYLU_ROLE),
    ...roleNames(ROLE_CATEGORIES.cult),
    'Düz Hain',
    ...roleNames(ROLE_CATEGORIES.neutral),
    'Düz Köylü'
];

function buildRandomRolePool(kind = 'all') {
    switch (kind) {
        case 'town':
            return [...ALL_TOWN_ROLE_POOL];
        case 'hain':
            return [...HAIN_ROLE_POOL];
        case 'neutral':
            return [...NEUTRAL_ROLE_POOL];
        case 'all':
        default:
            return [...ALL_RANDOM_ROLE_POOL];
    }
}

function pickRandomRoleSet(rolePool, count, usedRoles = new Set()) {
    const pool = Array.isArray(rolePool) ? rolePool : [];
    const targetCount = Math.max(0, parseInt(count) || 0);
    const available = shuffle(pool.filter(roleName => !usedRoles.has(roleName)));
    return available.slice(0, Math.min(targetCount, available.length));
}

function canParasiteChooseBody(parasite, target) {
    return Boolean(
        parasite &&
        parasite.role === PARASITE_ROLE &&
        !parasite.isAlive &&
        parasite.parasitePending &&
        target &&
        target.id !== parasite.id &&
        target.isAlive &&
        target.role !== PARASITE_ROLE
    );
}

function possessParasiteBody(parasite, target) {
    if (!canParasiteChooseBody(parasite, target)) return false;
    target.isAlive = false;
    target.parasiteBodyRoleHidden = target.roleHidden;
    target.roleHidden = true;
    target.parasiteBodyTaken = true;
    parasite.isAlive = true;
    parasite.username = target.username;
    parasite.parasiteBodyId = target.id;
    parasite.parasitePending = false;
    parasite.parasiteSelectedBodyId = null;
    parasite.parasiteNightsRemaining = 0;
    parasite.hasGun = false;
    parasite.hasCultGun = false;
    return true;
}

function advanceParasitePossession(parasite, players, random = Math.random) {
    if (!parasite || !parasite.parasitePending) return null;
    const selectedTarget = (players || []).find(player => player.id === parasite.parasiteSelectedBodyId);
    parasite.parasiteSelectedBodyId = null;
    if (canParasiteChooseBody(parasite, selectedTarget)) {
        possessParasiteBody(parasite, selectedTarget);
        return selectedTarget;
    }

    parasite.parasiteNightsRemaining = Math.max(0, (parasite.parasiteNightsRemaining || 0) - 1);
    if (parasite.parasiteNightsRemaining > 0) return null;

    const candidates = (players || []).filter(player => canParasiteChooseBody(parasite, player));
    if (candidates.length === 0) {
        parasite.parasitePending = false;
        return null;
    }

    const target = candidates[Math.floor(random() * candidates.length)];
    possessParasiteBody(parasite, target);
    return target;
}

function chooseParasiteFakeRole(players, random = Math.random) {
    const usedRoles = new Set((players || []).flatMap(player => [player.role, player.parasiteFakeRole]).filter(Boolean));
    const availableRoles = TOWN_ROLES.filter(role => !usedRoles.has(role));
    const options = availableRoles.length > 0 ? availableRoles : ['Sıradan Köylü'];
    return options[Math.floor(random() * options.length)];
}

function canRoleUseAttack(roleName, hasGun, eziciPatronStage = 1) {
    if (!roleName) return false;
    const attackRoles = new Set([
        'Gizleyici',
        'Düz Hain',
        MIXER_HAIN_ROLE,
        'Suikastçi',
        'Gölge Ajanı',
        'Susturucu',
        'Necromancer',
        'Büyücü Hain',
        'Duyucu Hain',
        TRIGGER_HAIN_ROLE,
        'Ninja Hain',
        'Kayıp Hain',
        'Seri Katil',
        'Vigilante',
        EZICI_PATRON_ROLE
    ]);

    if (!attackRoles.has(roleName)) return false;
    if (roleName === EZICI_PATRON_ROLE) return eziciPatronStage >= 2;
    if (roleName === 'Duyucu Hain' || roleName === TRIGGER_HAIN_ROLE || roleName === 'Gölge Ajanı' || roleName === 'Susturucu' || roleName === 'Necromancer' || roleName === 'Büyücü Hain' || roleName === MIXER_HAIN_ROLE) {
        return Boolean(hasGun);
    }
    if (roleName === 'Gizleyici' || roleName === 'Düz Hain' || roleName === 'Suikastçi' || roleName === 'Ninja Hain' || roleName === 'Kayıp Hain') {
        if (roleName === 'Düz Hain') return Boolean(hasGun);
        return Boolean(hasGun) || roleName === 'Suikastçi' || roleName === 'Kayıp Hain';
    }
    if (roleName === 'Vigilante') return true;
    if (roleName === 'Seri Katil') return true;
    return Boolean(hasGun);
}

function canHunterSpeakPublicly(player, room, now = Date.now()) {
    return Boolean(
        player &&
        player.role === 'Avcı Köylü' &&
        !player.isAlive &&
        player.hunterStand &&
        !player.hunterStandUsed &&
        room &&
        room.hunterStand &&
        room.hunterStand.playerId === player.id &&
        now < room.hunterStand.expiresAt
    );
}

const DETECTIVE_CATEGORIES = {
    weapon: 'Silah taşıyor mu?',
    protector: 'Koruyucu ya da engelleyici mi?',
    information: 'Bilgi rolü mü?',
    any: 'Bu üç kategoriden birinde mi?'
};
const DETECTIVE_PROTECTOR_ROLES = ['Doktor', 'Tuzakçı Köylü', 'Düzenbaz Köylü', 'Uyutucu', 'Astral', 'Necromancer', 'Müttefik', 'Susturucu'];
const DETECTIVE_INFORMATION_ROLES = ['Ayakçı', 'Gözcü', 'Kahin Köylü', 'Gölge Ajanı', 'Büyücü Hain'];

function getDetectiveAnswer(target, category) {
    if (!target || !Object.hasOwn(DETECTIVE_CATEGORIES, category)) return false;

    const hasWeapon = target.role === 'Vigilante' || target.role === 'Şerif' || target.role === 'Kundakçı' ||
        target.role === 'Seri Katil' || target.role === LOST_HAIN_ROLE ||
        (target.role === EZICI_PATRON_ROLE && getEziciPatronStage(target) >= 2) ||
        (isHainPlayer(target) && target.hasGun);
    const isProtectorOrBlocker = DETECTIVE_PROTECTOR_ROLES.includes(target.role);
    const isInformationRole = DETECTIVE_INFORMATION_ROLES.includes(target.role);

    switch (category) {
        case 'weapon': return hasWeapon;
        case 'protector': return isProtectorOrBlocker;
        case 'information': return isInformationRole;
        case 'any': return hasWeapon || isProtectorOrBlocker || isInformationRole;
        default: return false;
    }
}

function getSheriffShotOutcome(actor, target) {
    const targetIsArsonist = target.role === 'Kundakçı';
    const targetHasAutomaticShield = hasAutomaticShield(target);
    const targetIsTownsperson = !isHainPlayer(target) && !isCultPlayer(target) && !NEUTRAL_ROLES.includes(target.role);
    return {
        targetDies: !targetIsArsonist && !targetHasAutomaticShield,
        revealTargetRole: targetIsArsonist,
        sheriffDies: !targetIsArsonist && targetIsTownsperson && !isHainPlayer(actor) && !isCultPlayer(actor)
    };
}

function canBeLover(player) {
    return Boolean(player && !CULT_ROLE_NAMES.includes(player.role) && !NEUTRAL_ROLES.includes(player.role));
}

function shouldVigilanteDieAfterShot(attacker, victim) {
    return Boolean(attacker && victim && !isCultPlayer(attacker) && !attacker.isHain &&
        !isHainPlayer(victim) && !isCultPlayer(victim) && !NEUTRAL_ROLES.includes(victim.role));
}

function getCultActionMode(player, nightNumber) {
    if (!player || !player.isAlive || !isCultPlayer(player) || !player.hasCultGun) return null;
    if (player.role === CULT_LEADER_ROLE) return nightNumber % 2 === 0 ? 'CONVERT' : 'KILL';
    if (player.role === ARAYA_SIZAN_ROLE) return 'KILL';
    return player.isCultConverted ? 'KILL' : null;
}

function isCarrierShieldActive(player) {
    return Boolean(player && player.carrierShieldActive);
}

function hasAutomaticShield(player) {
    return Boolean(player && (isCarrierShieldActive(player) || roleHasAutomaticShield(player.role, player.eziciPatronStage)));
}

function canRoleKillShieldedRole(roleName, hasGun = false, eziciPatronStage = 1) {
    return ['Gizleyici', 'Seri Katil', LOST_HAIN_ROLE].includes(roleName) ||
        (roleName === TRIGGER_HAIN_ROLE && !hasGun) ||
        (roleName === EZICI_PATRON_ROLE && eziciPatronStage >= 3);
}

function roleHasAutomaticShield(roleName, eziciPatronStage = 1) {
    return ROLE_TRAITS[roleName]?.automaticShield === true ||
        (roleName === EZICI_PATRON_ROLE && eziciPatronStage >= 4);
}

function getEziciPatronStage(player) {
    if (!player || player.role !== EZICI_PATRON_ROLE) return 1;
    return Math.min(EZICI_PATRON_MAX_STAGE, Math.max(1, parseInt(player.eziciPatronStage, 10) || 1));
}

function advanceEziciPatronStage(player, amount = 1) {
    if (!player || player.role !== EZICI_PATRON_ROLE) return getEziciPatronStage(player);
    player.eziciPatronStage = Math.min(
        EZICI_PATRON_MAX_STAGE,
        getEziciPatronStage(player) + Math.max(0, parseInt(amount, 10) || 0)
    );
    return player.eziciPatronStage;
}

function advanceEziciPatronAfterNight(player, startingPlayerCount, killsThisNight) {
    const stage = getEziciPatronStage(player);
    if (!player || player.role !== EZICI_PATRON_ROLE || !player.isAlive) return stage;
    if (stage === 1 || startingPlayerCount < 10) return advanceEziciPatronStage(player);
    if (startingPlayerCount >= 10 && killsThisNight > 0) {
        return advanceEziciPatronStage(player, killsThisNight);
    }
    return stage;
}

function getRitualistTargetCount(playerCount) {
    if (playerCount <= 7) return 2;
    if (playerCount <= 11) return 3;
    return 4;
}

function recordRitualistGuess(actor, target, guessedRole) {
    if (!actor || !target || !target.id) return { result: 'invalid', correctCount: 0 };
    if (!Array.isArray(actor.ritualistGuessedPlayerIds)) actor.ritualistGuessedPlayerIds = [];
    if (actor.ritualistGuessedPlayerIds.includes(target.id)) {
        return { result: 'already-guessed', correctCount: actor.ritualistGuessedPlayerIds.length };
    }
    if (target.role !== guessedRole) {
        return { result: 'incorrect', correctCount: actor.ritualistGuessedPlayerIds.length };
    }
    actor.ritualistGuessedPlayerIds.push(target.id);
    return { result: 'correct', correctCount: actor.ritualistGuessedPlayerIds.length };
}

function getRitualistWinner(players) {
    return players.find(player =>
        player.role === RITUALIST_ROLE &&
        player.ritualistRequiredGuesses > 0 &&
        Array.isArray(player.ritualistGuessedPlayerIds) &&
        player.ritualistGuessedPlayerIds.length >= player.ritualistRequiredGuesses
    ) || null;
}

function isCultConversionTarget(target) {
    if (!target || isCultPlayer(target) || isHainPlayer(target)) return false;
    return TOWN_ROLES.includes(target.role);
}

function getCultWeaponRecipient(players, deadPlayerId) {
    const convertedPlayers = players.filter(player =>
        player.id !== deadPlayerId && player.isAlive && player.isCultConverted
    );
    if (convertedPlayers.length > 0) {
        return convertedPlayers[Math.floor(Math.random() * convertedPlayers.length)];
    }
    return players.find(player =>
        player.id !== deadPlayerId && player.isAlive && player.role === ARAYA_SIZAN_ROLE
    ) || null;
}

function getCleanedTargetIds(players, nightActions) {
    const cleanedTargetIds = new Set(players.filter(player => player.isCleaned).map(player => player.id));
    Object.entries(nightActions || {}).forEach(([actorId, action]) => {
            const cleaner = players.find(player => player.id === actorId);
            if (cleaner && cleaner.isAlive && cleaner.role === CLEANER_ROLE && !cleaner.hasGun &&
                action.actionType === 'CLEAN' && action.targetId && !action.blockedByTrap) {
                cleanedTargetIds.add(action.targetId);
            }
        });
    return cleanedTargetIds;
}

function canSeeCleanedMarker(viewer, target) {
    return Boolean(viewer && viewer.role === CLEANER_ROLE && target && target.isCleaned);
}

    function canCleanerCleanTarget(cleaner, target) {
        return Boolean(cleaner && cleaner.role === CLEANER_ROLE && cleaner.isAlive && !cleaner.hasGun &&
        target && target.isAlive && target.id !== cleaner.id);
    }

function hideCleanedDeathRoles(players, killedList, cleanedTargetIds) {
    cleanedTargetIds.forEach(targetId => {
        const target = players.find(player => player.id === targetId);
        if (!target || target.isAlive) return;
        target.roleHidden = true;
        const death = killedList.find(entry => entry.player.id === targetId);
        if (death) death.hiddenRole = true;
    });
}

function hasCultVictory(room, alivePlayers = room.players.filter(player => player.isAlive)) {
    const aliveCult = alivePlayers.filter(isCultPlayer);
    const aliveThreats = alivePlayers.filter(player => !isCultPlayer(player) && (
        isHainPlayer(player) || ['Seri Katil', 'Kundakçı', EZICI_PATRON_ROLE].includes(player.role)
    ));
    const aliveTownLeader = alivePlayers.some(player => ['Şerif', 'Başkan', AZIZ_ROLE].includes(player.role));
    return aliveCult.length > 0 && aliveThreats.length === 0 &&
        hasHainMajority(aliveCult.length, alivePlayers.length) && !aliveTownLeader;
}

function canSheriffShootOnDay(dayNumber) {
    return Number(dayNumber) > 1;
}

function getVoteWeight(player, dayNumber) {
    if (!player) return 1;
    return (player.role === 'Başkan' && player.isRevealed ? 3 : 1) +
        (player.azizNightBonusDay === dayNumber ? 1 : 0);
}

function getAzizAccusationBonus(target, dayNumber) {
    return target && target.isAlive && target.azizDayBonusDay === dayNumber ? 2 : 0;
}

function getAzizGuiltyBonus(defendant, dayNumber) {
    return defendant && defendant.azizDayBonusDay === dayNumber ? 1 : 0;
}

function getVoteCounts(votes, players, dayNumber) {
    const voteCounts = {};
    Object.entries(votes || {}).forEach(([voterId, targetId]) => {
        const voter = players.find(player => player.id === voterId);
        voteCounts[targetId] = (voteCounts[targetId] || 0) + getVoteWeight(voter, dayNumber);
    });
    players.forEach(target => {
        const bonus = getAzizAccusationBonus(target, dayNumber);
        if (bonus > 0) voteCounts[target.id] = (voteCounts[target.id] || 0) + bonus;
    });
    return voteCounts;
}

function canAzizUseDayPower(actor, target, phase) {
    return Boolean(actor && actor.isAlive && actor.role === AZIZ_ROLE && !actor.azizPowerUsed &&
        ['DAY', 'VOTE'].includes(phase) && target && target.isAlive && target.id !== actor.id);
}

function applyAzizDayPower(actor, target, dayNumber, phase = 'DAY') {
    if (!canAzizUseDayPower(actor, target, phase)) return false;
    actor.azizPowerUsed = true;
    target.azizDayBonusDay = dayNumber;
    return true;
}

function applyAzizNightBonus(target, nextDayNumber) {
    if (!target || !target.isAlive) return false;
    target.azizNightBonusDay = nextDayNumber;
    return true;
}

function hasAzizVictoryBlock(room) {
    return Boolean(room && room.players.some(player => player.isAlive && player.role === AZIZ_ROLE));
}

function hasSheriffVictoryBlock(room) {
    return room.players.some(player => player.isAlive && player.role === 'Şerif');
}

function buildMixerChatDeliveries(players, sender, text, alias) {
    return players.map(player => ({
        playerId: player.id,
        message: {
            sender: alias,
            text,
            type: isHainPlayer(player) ? 'mixer' : 'general'
        }
    }));
}

function canAstralUseRole(player, roleName, dayNumber) {
    const lastUsedDay = player?.astralRoleLastUsedDay?.[roleName];
    return lastUsedDay == null || dayNumber - lastUsedDay >= 2;
}

function canAstralUseDetectiveCategory(roleName, category) {
    return roleName !== 'Dedektif' || category == null || category === 'weapon';
}

function getAstralSources(room, actor) {
    return room.players
        .filter(source => !source.isAlive && !source.parasiteBodyTaken && ASTRAL_SOURCE_ROLES.includes(source.role) &&
            (source.role !== 'Vigilante' || source.ammo > 0) &&
            canAstralUseRole(actor, source.role, room.dayNumber))
        .map(source => ({ id: source.id, username: source.username, role: source.role, ammo: source.ammo }));
}

    function hasNecromancerRoleConflict(roleName, nightActions) {
        return Object.values(nightActions || {}).some(action =>
        action.actionType === 'NECROMANCER' && action.role === roleName);
    }
const isHainKoyluPlayer = player => Boolean(player && player.isHain && !player.isCult && player.role !== ARAYA_SIZAN_ROLE && !ALL_HAIN_ROLES.includes(player.role));
const getDeadRoleLabel = player => player.role === PARASITE_ROLE && !player.isAlive && player.parasiteFakeRole
    ? player.parasiteFakeRole
    : isHainKoyluPlayer(player) ? `Hain ${player.role}` : player.role;
const getPreviousGameRoles = room => {
    return room.players.flatMap(player => {
        if (player.parasiteBodyTaken) return [];
        if (player.role === PARASITE_ROLE && player.parasiteBodyId) {
            const body = room.players.find(candidate => candidate.id === player.parasiteBodyId);
            return [
                { username: player.originalUsername || player.username, role: getDeadRoleLabel({ ...player, isAlive: false }) },
                ...(body ? [{ username: body.username, role: getDeadRoleLabel(body) }] : [])
            ];
        }
        return [{ username: player.username, role: getDeadRoleLabel(player) }];
    });
};

function buildWizardMorningMessage(controlledRole, targetUsername) {
    return `🪄 ${controlledRole} gücünü ${targetUsername} kişisine karşı kullandın.`;
}

function isWizardControlAction(action) {
    return Boolean(action && action.actionType === 'WIZARD');
}

function canBePutToSleep(target, action) {
    return !(hasAutomaticShield(target) ||
        (target && target.role === EZICI_PATRON_ROLE && getEziciPatronStage(target) >= 3) ||
        (target && target.role === 'Büyücü Hain' && isWizardControlAction(action)));
}

function canWizardTarget(actor, controlled, target) {
    return Boolean(target && target.id !== controlled.id &&
        !(controlled.role === EZICI_PATRON_ROLE && getEziciPatronStage(controlled) >= 4));
}

function getVisibleShadowRole(viewer, target) {
    return viewer && viewer.role === 'Gölge Ajanı' && viewer.shadowRole && viewer.shadowRole.targetId === target.id
        ? viewer.shadowRole.role
        : null;
}

function updateNoDeathStreak(room) {
    const aliveCount = room.players.filter(player => player.isAlive).length;
    room.noDeathDays = aliveCount === room.dayStartAliveCount ? (room.noDeathDays || 0) + 1 : 0;
}

function emitRoleActionMessage(actor, text) {
    if (!actor || !actor.id || !text) return;
    io.to(actor.id).emit('chatMessage', { sender: `[${(actor.role || 'ROL').toUpperCase()}]`, text, type: 'green' });
}

function canUseAdditionalNightAction(actor, requestedActionType, existingNightAction) {
    if (!actor || !actor.isLover) return true;
    if (!existingNightAction || !existingNightAction.actionType || existingNightAction.actionType === 'PASS') return true;
    if (requestedActionType === existingNightAction.actionType) return true;
    if (requestedActionType === 'LOVER_PROTECT' || existingNightAction.actionType === 'LOVER_PROTECT') return false;
    if (requestedActionType === 'WIZARD' || existingNightAction.actionType === 'WIZARD') return false;
    return true;
}

function buildSpyChatDeliveries(players, text) {
    return players
        .filter(player => player.isAlive && player.role === 'Casus' && player.spyListenTonight)
        .map(player => ({
            playerId: player.id,
            message: { sender: 'Anonim', text, type: 'spy' }
        }));
}

function selectSpyListening(spy, dayNumber, listen) {
    if (!spy || !spy.isAlive || spy.role !== 'Casus') return 'Bu yeteneği yalnızca yaşayan Casus kullanabilir!';
    if (typeof listen !== 'boolean') return 'Dinleme seçimi geçersiz!';
    if (spy.spyListenChoiceDay === dayNumber) return 'Bu gün için Casus seçimini zaten yaptın!';
    if (listen && spy.spyListenUses <= 0) return 'Casus dinleme hakkın kalmadı!';

    spy.spyListenChoiceDay = dayNumber;
    spy.spyListenTonight = listen;
    if (listen) spy.spyListenUses--;
    return null;
}

function getTriggerHainTargetCandidates(players, trigger) {
    return players.filter(player =>
        player.isAlive && player.id !== trigger.id && !isHainPlayer(player)
    );
}

function getExecutionerTargetCandidates(players, executioner) {
    return players.filter(player => player.isAlive && player.id !== executioner.id);
}

function chooseExecutionerTarget(players, executioner) {
    const candidates = getExecutionerTargetCandidates(players, executioner);
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    executioner.executionerTargetId = target ? target.id : null;
}

function getExecutionerWinner(players, hangedPlayerId) {
    const hangedPlayer = players.find(player => player.id === hangedPlayerId);
    if (!hangedPlayer) return null;

    return players.find(player => {
        if (player.role !== EXECUTIONER_ROLE) return false;
        const target = players.find(candidate => candidate.id === player.executionerTargetId);
        return (player.isAlive && player.executionerTargetId === hangedPlayerId) ||
            (player.id === hangedPlayerId && !player.isAlive && target && !target.isAlive);
    }) || null;
}

function chooseTriggerHainTarget(room, trigger) {
    const candidates = getTriggerHainTargetCandidates(room.players, trigger);
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    trigger.triggerHainTargetId = target ? target.id : null;
    trigger.triggerHainTargetRole = target ? target.role : null;
}

function refreshTriggerHainTargets(room) {
    room.players
        .filter(player => player.role === TRIGGER_HAIN_ROLE)
        .forEach(trigger => {
            const target = room.players.find(player => player.id === trigger.triggerHainTargetId);
            if (!target || !target.isAlive || isHainPlayer(target)) {
                chooseTriggerHainTarget(room, trigger);
            }
        });
}

function isTriggerHainGuessCorrect(target, assignedRole) {
    return Boolean(target && target.isAlive && target.role === assignedRole);
}

function sendNightChatToSpies(room, text) {
    buildSpyChatDeliveries(room.players, text).forEach(({ playerId, message }) => {
        io.to(playerId).emit('chatMessage', message);
    });
}

function getNightChatNoticeRecipients(players) {
    return [...new Set(players
        .filter(player => player.isAlive && (
            player.isLover ||
            (isHainPlayer(player) && player.role !== LOST_HAIN_ROLE) ||
            isCultPlayer(player)
        ))
        .map(player => player.id))];
}

function getAllyProtectionLimit(playerCount) {
    return playerCount > 10 ? 3 : 2;
}

function canUseAllyProtection(actor, target, dayNumber, playerCount = 0) {
    if (!actor || actor.role !== 'Müttefik' || actor.allyProtectDisabled) return false;
    if (!target || !target.isAlive) return false;
    if (!actor.isAlive && target.id === actor.id) return false;
    if (dayNumber > 1 && actor.allyTargetId !== target.id) return false;
    return actor.allyProtectUses < getAllyProtectionLimit(playerCount || actor.startingPlayerCount || 0);
}

function createBotPlayer(index) {
    return {
        id: `bot-${index}`,
        username: `bot ${index}`,
        isBot: true,
        isHost: false,
        role: null,
        eziciPatronStage: 1,
        isAlive: true,
        hasGun: false,
        ammo: 0,
        jesterShield: 1,
        isRevealed: false,
        isDoused: false,
        isCleaned: false,
        hasStolen: false,
        hasAssassinated: false,
        isHain: false,
        shadowRole: null,
        spyListenUses: 2,
        spyListenTonight: false,
        spyListenChoiceDay: 0,
        triggerHainTargetId: null,
        triggerHainTargetRole: null,
        executionerTargetId: null,
        roleHidden: false,
        hunterStand: false,
        hunterStandUsed: false,
        ninjaUsed: false,
        isLover: false,
        loverPartnerId: null,
        loverProtectUsed: false,
        allyTargetId: null,
            allyProtectUses: 0,
            isCult: false,
            isCultConverted: false,
            hasCultGun: false,
            isSick: false,
            carrierShieldActive: false,
                    carrierRoleOptions: [],
                    astralRoleLastUsedDay: {}
    };
}

function syncRoomBots(room, requestedCount) {
    const count = Math.min(Math.max(0, parseInt(requestedCount) || 0), 20);
    room.players = room.players.filter(player => !player.isBot || Number(player.id.slice(4)) <= count);
    const existingBotIds = new Set(room.players.filter(player => player.isBot).map(player => player.id));
    for (let index = 1; index <= count; index++) {
        if (!existingBotIds.has(`bot-${index}`)) room.players.push(createBotPlayer(index));
    }
}

function createRoomCode() {
    return Math.random().toString(36).substring(2, 7).toUpperCase();
}

function shuffle(array) {
    return array.sort(() => Math.random() - 0.5);
}

function selectRandomUniqueRoles(rolePool, count, usedRoles) {
    return shuffle(rolePool.filter(roleName => !usedRoles.has(roleName))).slice(0, Math.max(0, count));
}

function assignCategoryRoles(room, shuffledPlayers, startIndex, categoryRoles, requestedCount, usedRoles) {
    const availablePlayers = Math.max(0, shuffledPlayers.length - startIndex);
    const count = Math.min(Math.max(0, parseInt(requestedCount) || 0), categoryRoles.length, availablePlayers);
    const selectedRoles = selectRandomUniqueRoles(categoryRoles, count, usedRoles);

    selectedRoles.forEach((roleName, offset) => {
        const player = room.players.find(player => player.id === shuffledPlayers[startIndex + offset].id);
        player.role = roleName;
        player.isHain = ALL_HAIN_ROLES.includes(roleName);
        player.isAlive = true;
        player.ammo = roleName === 'Vigilante' ? 3 : 0;
        usedRoles.add(roleName);
    });

    return startIndex + selectedRoles.length;
}

function assignCultRoles(room, shuffledPlayers, startIndex, requestedCount, usedRoles) {
    const availablePlayers = Math.max(0, shuffledPlayers.length - startIndex);
    const count = Math.min(Math.max(0, parseInt(requestedCount) || 0), roleNames(ROLE_CATEGORIES.cult).length, availablePlayers);
    const selectedRoles = count > 0 ? [CULT_LEADER_ROLE, ...(count > 1 ? [ARAYA_SIZAN_ROLE] : [])] : [];

    selectedRoles.forEach((roleName, offset) => {
        const player = room.players.find(candidate => candidate.id === shuffledPlayers[startIndex + offset].id);
        if (!player || usedRoles.has(roleName)) return;
        player.role = roleName;
        player.isHain = roleName === ARAYA_SIZAN_ROLE;
        player.isAlive = true;
        usedRoles.add(roleName);
    });

    return startIndex + selectedRoles.length;
}

function assignHainKoyluRoles(room, shuffledPlayers, startIndex, requestedCount, usedRoles) {
    const availablePlayers = Math.max(0, shuffledPlayers.length - startIndex);
    const count = Math.min(Math.max(0, parseInt(requestedCount) || 0), availablePlayers);
    const availableRoles = TOWN_ROLES.filter(role => role !== 'Düz Köylü' && !usedRoles.has(role));

    shuffle(availableRoles).slice(0, count).forEach((roleName, offset) => {
        const player = room.players.find(player => player.id === shuffledPlayers[startIndex + offset].id);
        player.role = roleName;
        player.isHain = true;
        player.isAlive = true;
        player.hasGun = false;
        player.ammo = roleName === 'Vigilante' ? 3 : 0;
        player.hunterStand = false;
        player.hunterStandUsed = false;
        player.ninjaUsed = false;
        usedRoles.add(roleName);
    });

    return startIndex + Math.min(count, availableRoles.length);
}

function assignConfiguredRoles(room, shuffledPlayers, roleCounts, usedRoles) {
    const configuredRoles = CONFIGURABLE_ROLE_NAMES.flatMap(roleName =>
        Array.from({
            length: ['Düz Köylü', 'Düz Hain'].includes(roleName)
                ? Math.max(0, parseInt(roleCounts[roleName]) || 0)
                : Math.min(1, Math.max(0, parseInt(roleCounts[roleName]) || 0))
        }, () => roleName)
    );
    const selectedRoles = shuffle(configuredRoles).slice(0, shuffledPlayers.length);

    selectedRoles.forEach((roleName, index) => {
        const player = room.players.find(candidate => candidate.id === shuffledPlayers[index].id);
        player.role = roleName;
        player.isHain = ALL_HAIN_ROLES.includes(roleName);
        player.isAlive = true;
        player.ammo = roleName === 'Vigilante' ? 3 : 0;
        usedRoles.add(roleName);
    });

    return selectedRoles.length;
}

function assignRandomRolePool(room, shuffledPlayers, startIndex, rolePool, requestedCount, usedRoles) {
    const availablePlayers = Math.max(0, shuffledPlayers.length - startIndex);
    const count = Math.min(Math.max(0, parseInt(requestedCount) || 0), rolePool.length, availablePlayers);
    const selectedRoles = pickRandomRoleSet(rolePool, count, usedRoles);

    selectedRoles.forEach((roleName, offset) => {
        const player = room.players.find(candidate => candidate.id === shuffledPlayers[startIndex + offset].id);
        if (!player) return;
        player.role = roleName;
        player.isHain = ALL_HAIN_ROLES.includes(roleName);
        player.isAlive = true;
        player.ammo = roleName === 'Vigilante' ? 3 : 0;
        usedRoles.add(roleName);
    });

    return startIndex + selectedRoles.length;
}

function assignLovers(room, requestedPairs) {
    room.loverPair = [];
    room.loverShieldUsed = false;
    room.players.forEach(player => {
        player.isLover = false;
        player.loverPartnerId = null;
        player.loverProtectUsed = false;
    });

    const pairCount = Math.max(0, parseInt(requestedPairs) || 0);
    for (let pairIndex = 0; pairIndex < pairCount; pairIndex++) {
        const available = room.players.filter(player =>
            player.isAlive && !player.isLover && canBeLover(player)
        );
        const possiblePairs = [];
        for (let firstIndex = 0; firstIndex < available.length; firstIndex++) {
            for (let secondIndex = firstIndex + 1; secondIndex < available.length; secondIndex++) {
                const first = available[firstIndex];
                const second = available[secondIndex];
                if (isHainPlayer(first) && isHainPlayer(second)) continue;
                possiblePairs.push([first, second]);
            }
        }
        if (possiblePairs.length === 0) break;
        const [first, second] = possiblePairs[Math.floor(Math.random() * possiblePairs.length)];
        first.isLover = true;
        second.isLover = true;
        first.loverPartnerId = second.id;
        second.loverPartnerId = first.id;
        room.loverPair.push(first.id, second.id);
        io.to(first.id).emit('systemAnnounce', `[SİSTEM] 💗 Aşığın: ${second.username}`);
        io.to(second.id).emit('systemAnnounce', `[SİSTEM] 💗 Aşığın: ${first.username}`);
    }
}

function assignGuns(room) {
    const hains = room.players.filter(p => p.isAlive && ALL_HAIN_ROLES.includes(p.role) && p.role !== LOST_HAIN_ROLE && !isHainKoyluPlayer(p));
    hains.forEach(h => h.hasGun = false);

    const priority = ['Gizleyici', 'Düz Hain', MIXER_HAIN_ROLE, 'Suikastçi', 'Duyucu Hain', 'Ninja Hain', 'Gölge Ajanı', CLEANER_ROLE, 'Susturucu', TRIGGER_HAIN_ROLE, 'Necromancer', 'Büyücü Hain'];
    for (let roleName of priority) {
        const owners = hains.filter(h => h.role === roleName);
        if (owners.length === 0) continue;
        const owner = roleName === 'Düz Hain' ? shuffle([...owners])[0] : owners[0];
        owner.hasGun = true;
        io.to(owner.id).emit('systemAnnounce', '[SİSTEM] 🔫 Silah senin elinde! Gece saldırısını sen gerçekleştireceksin.');
        break;
    }
}

function getUnusedRoleOptions(room) {
    const usedRoles = new Set(room.players.map(player => player.role).filter(Boolean));
    return CONFIGURABLE_ROLE_NAMES.filter(roleName =>
        roleName !== CARRIER_ROLE && roleName !== EZICI_PATRON_ROLE &&
        !CULT_ROLE_NAMES.includes(roleName) && !usedRoles.has(roleName)
    );
}

function spreadSickness(room) {
    const actions = room.nightActions || {};
    const playersById = new Map(room.players.map(player => [player.id, player]));
    const visitorsByTarget = new Map();
    const queue = room.players.filter(player => player.isSick).map(player => player.id);
    const infected = new Set(queue);

    Object.entries(actions).forEach(([actorId, action]) => {
        if (!action || action.noVisit || action.blockedByTrap || !action.targetId || action.targetId === 'IGNITE') return;
        if (!visitorsByTarget.has(action.targetId)) visitorsByTarget.set(action.targetId, []);
        visitorsByTarget.get(action.targetId).push(actorId);
    });

    while (queue.length > 0) {
        const sickId = queue.shift();
        const visited = actions[sickId]?.targetId;
        const relatedIds = [visited, ...(visitorsByTarget.get(sickId) || [])];
        relatedIds.filter(Boolean).forEach(playerId => {
            const player = playersById.get(playerId);
            if (!player || infected.has(playerId)) return;
            player.isSick = true;
            infected.add(playerId);
            queue.push(playerId);
        });
    }
}

function registerAzizNightBonus(room, targetId) {
    const target = room.players.find(player => player.id === targetId && player.isAlive);
    if (!applyAzizNightBonus(target, room.dayNumber + 1)) return;
    io.to(room.code).emit('systemAnnounce', `✨ ${target.username} yarınki oylamalarda +1 oy gücü kazandı.`);
}

function prepareCarrierTransformation(room) {
    const carrier = room.players.find(player => player.role === CARRIER_ROLE);
    if (!carrier) return;
    if (!carrier.isAlive) {
        carrier.carrierRoleOptions = [];
        carrier.carrierShieldActive = false;
        return;
    }
    const livingPlayers = room.players.filter(player => player.isAlive);
    if (!livingPlayers.length || !livingPlayers.every(player => player.isSick)) return;
    carrier.carrierShieldActive = true;
    if (carrier.carrierRoleOptions?.length > 0) return;
    carrier.carrierRoleOptions = getUnusedRoleOptions(room);
    if (carrier.carrierRoleOptions.length > 0) {
        io.to(carrier.id).emit('carrierRoleChoice', { roles: carrier.carrierRoleOptions });
    }
}

function transformCarrier(room, carrier, newRole) {
    if (!carrier || !carrier.isAlive || carrier.role !== CARRIER_ROLE) return false;
    const options = carrier.carrierRoleOptions || [];
    if (!options.includes(newRole)) return false;

    carrier.carrierShieldActive = isCarrierShieldActive(carrier) && roleHasAutomaticShield(newRole);
    carrier.role = newRole;
    carrier.carrierRoleOptions = [];
    carrier.isHain = ALL_HAIN_ROLES.includes(newRole);
    carrier.isSick = true;
    carrier.hasGun = false;
    carrier.ammo = newRole === 'Vigilante' ? 3 : 0;
    carrier.sheriffShotsUsed = 0;
    carrier.sheriffLastShotDay = 0;
    carrier.ritualistRequiredGuesses = newRole === RITUALIST_ROLE
        ? getRitualistTargetCount(room.startingPlayerCount || room.players.length)
        : 0;
    carrier.ritualistGuessedPlayerIds = [];
    carrier.ritualistLastGuessNight = null;
    carrier.executionerTargetId = null;
    if (newRole === EXECUTIONER_ROLE) chooseExecutionerTarget(room.players, carrier);
    if (newRole === 'Müttefik') {
        carrier.allyTargetId = carrier.id;
        carrier.allyProtectUses = 0;
        carrier.allyProtectDisabled = false;
    }
    if (newRole === 'Ninja Hain') carrier.ninjaUsed = false;
    assignGuns(room);
    io.to(carrier.id).emit('yourRole', { role: carrier.role, isHain: carrier.isHain });
    return true;
}

function sendGameState(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;
    refreshTriggerHainTargets(room);

    room.players.forEach(player => {
        const isHain = isHainPlayer(player);
        const buildPlayerState = (source, overrides = {}) => {
            const p = { ...source, ...overrides };
            const isAllyTraitor = player.role !== LOST_HAIN_ROLE && isHain && p.role !== LOST_HAIN_ROLE && isHainPlayer(p);
            return {
                id: p.id,
                username: p.username,
                isAlive: p.isAlive,
                role: p.roleRevealed && p.role ? p.role : ((!p.isAlive && p.role && !p.roleHidden && !p.isCleaned) ? getDeadRoleLabel(p) : null),
                roleRevealed: Boolean(p.roleRevealed),
                isAllyTraitor: isAllyTraitor,
                isCultAlly: isCultPlayer(player) && isCultPlayer(p) && (p.publicIdentityId || p.id) !== player.id,
                isAllyTarget: player.role === 'Müttefik' && player.allyTargetId === (p.publicIdentityId || p.id),
                isRevealed: p.isRevealed,
                isDoused: player.role === 'Kundakçı' && p.isDoused,
                isCleaned: canSeeCleanedMarker(player, p),
                isSick: player.role === CARRIER_ROLE && p.isSick,
                shadowRole: getVisibleShadowRole(player, p),
                azizVoteBonus: p.azizNightBonusDay === room.dayNumber ? 1 : 0,
                azizAccusationBonus: p.azizDayBonusDay === room.dayNumber ? 2 : 0
            };
        });
        const parasiteByBodyId = new Map(room.players
            .filter(candidate => candidate.role === PARASITE_ROLE && candidate.parasiteBodyId)
            .map(parasite => [parasite.parasiteBodyId, parasite]));
        const playerListState = room.players.flatMap(p => {
            if (p.parasiteBodyTaken) {
                const parasite = parasiteByBodyId.get(p.id);
                if (!parasite) {
                    return [buildPlayerState(p, { roleHidden: true })];
                }
                return [
                    buildPlayerState(parasite.isAlive ? p : parasite, {
                        id: parasite.id,
                        username: p.username,
                        isAlive: parasite.isAlive,
                        roleHidden: parasite.isAlive ? p.parasiteBodyRoleHidden : false,
                        publicIdentityId: p.id
                    })
                ];
            }
            if (p.role === PARASITE_ROLE && p.parasiteBodyId) {
                return [buildPlayerState(p, {
                    id: `parasite-corpse-${p.id}`,
                    username: p.originalUsername || p.username,
                    isAlive: false,
                    roleHidden: false,
                    roleRevealed: false,
                    isCleaned: false
                })];
            }
            return [buildPlayerState(p)];
        });

        io.to(player.id).emit('gameStateUpdate', {
            players: playerListState,
            wizardTargets: player.role === 'Büyücü Hain'
                ? room.players
                    .filter(p => p.isAlive && p.id !== player.id && !isHainPlayer(p) &&
                        !(p.role === EZICI_PATRON_ROLE && getEziciPatronStage(p) >= 4))
                    .map(p => ({ id: p.id, username: p.username }))
                : [],
            necromancerTargets: player.role === 'Necromancer'
                ? room.players
                    .filter(p => !p.isAlive && !p.parasiteBodyTaken && NECROMANCER_SOURCE_ROLES.includes(p.role))
                    .map(p => ({ id: p.id, username: p.username, role: p.role, ammo: p.ammo, ninjaUsed: p.ninjaUsed }))
                : [],
            astralTargets: player.role === 'Astral' ? getAstralSources(room, player) : [],
            phase: room.phase,
            timeLeft: room.timeLeft,
            dayNumber: room.dayNumber,
            defendantId: room.defendantId,
            hasGun: player.hasGun,
            jesterShield: player.jesterShield,
            isRevealed: player.isRevealed,
            hasStolen: player.hasStolen,
            hasAssassinated: player.hasAssassinated,
            isHain: player.isHain,
            triggerHainTargetRole: player.role === TRIGGER_HAIN_ROLE ? player.triggerHainTargetRole : null,
            spyListenUses: player.role === 'Casus' ? player.spyListenUses : null,
            spyListenChoiceMade: player.role === 'Casus' && player.spyListenChoiceDay === room.dayNumber,
            hunterStand: player.hunterStand,
            ninjaUsed: player.ninjaUsed,
            isLover: player.isLover,
            loverPartnerId: player.loverPartnerId,
            loverProtectUsed: player.loverProtectUsed || room.loverShieldUsed,
            allyTargetId: player.role === 'Müttefik' ? player.allyTargetId : null,
            allyProtectUses: player.role === 'Müttefik' ? player.allyProtectUses : 0,
            allyProtectLimit: player.role === 'Müttefik'
                ? getAllyProtectionLimit(room.startingPlayerCount || room.players.length)
                : 0,
            allyProtectDisabled: player.role === 'Müttefik' && player.allyProtectDisabled,
            isSick: player.isSick,
            carrierRoleOptions: player.role === CARRIER_ROLE ? player.carrierRoleOptions : [],
            eziciPatronStage: player.role === EZICI_PATRON_ROLE ? getEziciPatronStage(player) : null,
            mixerTargetId: player.role === MIXER_HAIN_ROLE ? player.mixerTargetId : null,
            sheriffShotsUsed: player.sheriffShotsUsed || 0,
            sheriffLastShotDay: player.sheriffLastShotDay || 0,
            azizPowerUsed: Boolean(player.azizPowerUsed),
            ritualistRoleOptions: player.role === RITUALIST_ROLE ? [...new Set(CONFIGURABLE_ROLE_NAMES)] : [],
            ritualistCorrectGuesses: player.role === RITUALIST_ROLE
                ? (player.ritualistGuessedPlayerIds || []).length
                : 0,
            ritualistRequiredGuesses: player.role === RITUALIST_ROLE ? player.ritualistRequiredGuesses || 0 : 0,
            ritualistGuessedPlayerIds: player.role === RITUALIST_ROLE ? player.ritualistGuessedPlayerIds || [] : [],
            ritualistGuessMade: player.role === RITUALIST_ROLE && player.ritualistLastGuessNight === room.dayNumber,
            executionerTargetName: player.role === EXECUTIONER_ROLE
                ? room.players.find(candidate => candidate.id === player.executionerTargetId)?.username || null
                : null,
            executionerTargetDead: player.role === EXECUTIONER_ROLE &&
                Boolean(room.players.find(candidate => candidate.id === player.executionerTargetId && !candidate.isAlive)),
            isCultMember: isCultPlayer(player),
            hasCultGun: Boolean(player.hasCultGun),
            cultActionMode: getCultActionMode(player, room.dayNumber),
            parasiteChoiceOpen: player.role === PARASITE_ROLE && Boolean(player.parasitePending) && room.phase === 'NIGHT',
            parasiteNightsRemaining: player.role === PARASITE_ROLE ? player.parasiteNightsRemaining || 0 : 0,
            parasiteBodySelectionMade: player.role === PARASITE_ROLE && Boolean(player.parasiteSelectedBodyId),
            parasiteBodySelectionName: player.role === PARASITE_ROLE
                ? room.players.find(candidate => candidate.id === player.parasiteSelectedBodyId)?.username || null
                : null
        });
    });
}

io.on('connection', (socket) => {

    socket.on('createRoom', ({ username }) => {
        const roomCode = createRoomCode();
        rooms[roomCode] = {
            code: roomCode,
            hostId: socket.id,
            players: [],
            phase: 'LOBBY',
            dayNumber: 1,
            trialCount: 0,
            timer: null,
            timeLeft: 0,
            votes: {},
            defendantId: null,
            judgmentVotes: {},
            nightActions: {},
            mutedPlayerId: null,
            hainKoyluCountdown: null,
            hainKoyluCountdownPending: false,
            hunterStand: null,
            noDeathDays: 0,
            dayStartAliveCount: 0,
            loverShieldUsed: false,
            settings: {
                randomTownCount: 0,
                randomHainCount: 0,
                randomNeutralCount: 0,
                randomAllCount: 0,
                korumaKoylusuCount: 0,
                silahliKoyluCount: 0,
                arastirmaciKoyluCount: 0,
                tarikatCount: 0,
                silahliHainCount: 1,
                destekciHainCount: 0,
                hainKoyluCount: 0,
                silahliTarafsizCount: 0,
                normalTarafsizCount: 0,
                dayTime: 25,
                voteTime: 20,
                defenseTime: 15,
                judgmentTime: 15,
                nightTime: 15,
                asikCount: 0,
                botCount: 0
            }
        };

        socket.roomCode = roomCode;
        const player = { 
            id: socket.id, 
            username: username || 'Oyuncu 1', 
            isHost: true, 
            role: null, 
            eziciPatronStage: 1,
            isAlive: true,
            hasGun: false,
            ammo: 0,
            jesterShield: 1,
            isRevealed: false,
            isDoused: false,
            isCleaned: false,
            hasStolen: false,
            hasAssassinated: false,
            isHain: false,
            shadowRole: null,
            triggerHainTargetId: null,
            triggerHainTargetRole: null,
            executionerTargetId: null,
            spyListenUses: 2,
            spyListenTonight: false,
            spyListenChoiceDay: 0,
                roleHidden: false,
                hunterStand: false,
                hunterStandUsed: false,
                ninjaUsed: false,
                isLover: false,
                loverPartnerId: null,
                loverProtectUsed: false,
                allyTargetId: null,
                    allyProtectUses: 0,
                        isCult: false,
                        isCultConverted: false,
                        hasCultGun: false,
                    isSick: false,
                    carrierShieldActive: false,
                    carrierRoleOptions: [],
                    sheriffShotsUsed: 0,
                    sheriffLastShotDay: 0,
                    azizPowerUsed: false,
                    azizNightBonusDay: null,
                    azizDayBonusDay: null
        };
        rooms[roomCode].players.push(player);

        socket.join(roomCode);
        socket.emit('roomCreated', { roomCode, player, settings: rooms[roomCode].settings });
        io.to(roomCode).emit('updatePlayerList', rooms[roomCode].players);
    });

    socket.on('joinRoom', ({ username, roomCode }) => {
        if (!roomCode) return socket.emit('errorMsg', 'Oda kodu giriniz!');
        const code = roomCode.trim().toUpperCase();
        const room = rooms[code];

        if (!room) return socket.emit('errorMsg', 'Oda bulunamadı!');
        if (room.phase !== 'LOBBY') return socket.emit('errorMsg', 'Oyun zaten başladı!');

        socket.roomCode = code;
        const player = { 
            id: socket.id, 
            username: username || 'Oyuncu', 
            isHost: false, 
            role: null, 
            eziciPatronStage: 1,
            isAlive: true,
            hasGun: false,
            ammo: 0,
            jesterShield: 1,
            isRevealed: false,
            isDoused: false,
            isCleaned: false,
            hasStolen: false,
            hasAssassinated: false,
            isHain: false,
            shadowRole: null,
            triggerHainTargetId: null,
            triggerHainTargetRole: null,
            executionerTargetId: null,
            spyListenUses: 2,
            spyListenTonight: false,
            spyListenChoiceDay: 0,
            roleHidden: false,
            hunterStand: false,
            hunterStandUsed: false,
            ninjaUsed: false,
            isLover: false,
            loverPartnerId: null,
            loverProtectUsed: false,
            allyTargetId: null,
                allyProtectUses: 0,
                isCult: false,
                isCultConverted: false,
                hasCultGun: false,
                isSick: false,
                carrierShieldActive: false,
                carrierRoleOptions: [],
                astralRoleLastUsedDay: {},
                sheriffShotsUsed: 0,
                sheriffLastShotDay: 0
        };

        room.players.push(player);
        socket.join(code);
        socket.emit('joinedRoom', { roomCode: code, player, settings: room.settings, previousGameRoles: room.previousGameRoles || [] });
        io.to(code).emit('updatePlayerList', room.players);
    });

    socket.on('updateSettings', ({ roomCode, settings }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || room.hostId !== socket.id || room.phase !== 'LOBBY') return;

        room.settings = { ...room.settings, ...settings };
        io.to(code).emit('settingsUpdated', room.settings);
    });

    socket.on('returnToLobby', ({ roomCode } = {}) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room) return;

        if (room.timer) clearInterval(room.timer);
        room.phase = 'LOBBY';
        room.dayNumber = 1;
        room.trialCount = 0;
        room.votes = {};
        room.defendantId = null;
        room.judgmentVotes = {};
        room.nightActions = {};
        room.mutedPlayerId = null;
        room.noDeathDays = 0;
        room.dayStartAliveCount = 0;
        room.hainKoyluCountdown = null;
        room.hainKoyluCountdownPending = false;
        room.loverPair = [];

        if (!room.players.some(p => p.id === room.hostId)) {
            if (room.players.length > 0) room.hostId = room.players[0].id;
        }

        room.players.forEach(p => {
            p.username = p.originalUsername || p.username;
            p.role = null;
            p.eziciPatronStage = 1;
            p.isAlive = true;
            p.hasGun = false;
            p.ammo = 0;
            p.jesterShield = 1;
            p.isRevealed = false;
            p.isDoused = false;
            p.isCleaned = false;
            p.hasStolen = false;
            p.hasAssassinated = false;
            p.isHain = false;
            p.shadowRole = null;
            p.triggerHainTargetId = null;
            p.triggerHainTargetRole = null;
            p.executionerTargetId = null;
            p.spyListenUses = 2;
            p.spyListenTonight = false;
            p.spyListenChoiceDay = 0;
            p.roleHidden = false;
            p.isHost = (p.id === room.hostId);
            p.roleHidden = false;
            p.hunterStand = false;
            p.hunterStandUsed = false;
            p.isLover = false;
            p.loverPartnerId = null;
            p.loverProtectUsed = false;
            p.allyTargetId = null;
            p.allyProtectUses = 0;
            p.isCult = false;
            p.isCultConverted = false;
            p.hasCultGun = false;
            p.isSick = false;
            p.carrierShieldActive = false;
            p.carrierRoleOptions = [];
            p.ninjaUsed = false;
            p.ritualistRequiredGuesses = 0;
            p.ritualistGuessedPlayerIds = [];
            p.ritualistLastGuessNight = null;
            p.mixerTargetId = null;
            p.astralRoleLastUsedDay = {};
            p.roleRevealed = false;
            p.azizPowerUsed = false;
            p.azizNightBonusDay = null;
            p.azizDayBonusDay = null;
            p.parasitePending = false;
            p.parasiteNightsRemaining = 0;
            p.parasiteSelectedBodyId = null;
            p.parasiteBodyId = null;
            p.parasiteBodyTaken = false;
            p.parasiteBodyRoleHidden = false;
            p.parasiteFakeRole = null;
        });
        room.hunterStand = null;

        io.to(code).emit('returnedToLobby', { settings: room.settings, hostId: room.hostId, previousGameRoles: room.previousGameRoles || [] });
        io.to(code).emit('updatePlayerList', room.players);
    });

    socket.on('startGame', ({ roomCode } = {}) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];

        if (!room) return socket.emit('errorMsg', 'Oda bulunamadı!');
        if (room.hostId !== socket.id) return socket.emit('errorMsg', 'Sadece oda kurucusu oyunu başlatabilir!');

        const cfg = room.settings;
        syncRoomBots(room, cfg.botCount);
        const totalPlayers = room.players.length;
        room.startingPlayerCount = totalPlayers;

        const shuffled = shuffle([...room.players]);
        let idx = 0;
        const usedRoles = new Set();

        const hasConfiguredRoles = Object.values(cfg.normalRoleCounts || {}).some(count => parseInt(count) > 0);
        if (hasConfiguredRoles) idx = assignConfiguredRoles(room, shuffled, cfg.normalRoleCounts, usedRoles);
        idx = assignCategoryRoles(room, shuffled, idx, ROLE_CATEGORIES.hain['Silahlı Hainler'], cfg.silahliHainCount, usedRoles);
        idx = assignCategoryRoles(room, shuffled, idx, ROLE_CATEGORIES.hain['Destekçi Hainler'], cfg.destekciHainCount, usedRoles);
        idx = assignCategoryRoles(room, shuffled, idx, ROLE_CATEGORIES.neutral['Silahlı Tarafsızlar'], cfg.silahliTarafsizCount, usedRoles);
        idx = assignCategoryRoles(room, shuffled, idx, ROLE_CATEGORIES.neutral['Normal Tarafsızlar'], cfg.normalTarafsizCount, usedRoles);
        idx = assignCategoryRoles(room, shuffled, idx, ROLE_CATEGORIES.town['Koruma Köylüleri'], cfg.korumaKoylusuCount, usedRoles);
        idx = assignCategoryRoles(room, shuffled, idx, ROLE_CATEGORIES.town['Silahlı Köylüler'], cfg.silahliKoyluCount, usedRoles);
        idx = assignCategoryRoles(room, shuffled, idx, ROLE_CATEGORIES.town['Araştırmacı Köylüler'], cfg.arastirmaciKoyluCount, usedRoles);
        idx = assignCultRoles(room, shuffled, idx, cfg.tarikatCount, usedRoles);
        idx = assignHainKoyluRoles(room, shuffled, idx, cfg.hainKoyluCount, usedRoles);
        idx = assignRandomRolePool(room, shuffled, idx, buildRandomRolePool('town'), cfg.randomTownCount, usedRoles);
        idx = assignRandomRolePool(room, shuffled, idx, buildRandomRolePool('hain'), cfg.randomHainCount, usedRoles);
        idx = assignRandomRolePool(room, shuffled, idx, buildRandomRolePool('neutral'), cfg.randomNeutralCount, usedRoles);
        idx = assignRandomRolePool(room, shuffled, idx, buildRandomRolePool('all'), cfg.randomAllCount, usedRoles);

        while (idx < totalPlayers) {
            const player = room.players.find(x => x.id === shuffled[idx].id);
            player.role = 'Düz Köylü';
            player.isAlive = true;
            idx++;
        }

        room.players.forEach(player => {
            player.originalUsername = player.username;
            player.eziciPatronStage = 1;
            player.allyTargetId = null;
            player.azizPowerUsed = false;
            player.azizNightBonusDay = null;
            player.azizDayBonusDay = null;
            player.allyProtectUses = 0;
            player.allyProtectDisabled = false;
            player.triggerHainTargetId = null;
            player.triggerHainTargetRole = null;
            player.spyListenUses = 2;
            player.spyListenTonight = false;
            player.spyListenChoiceDay = 0;
            player.isSick = player.role === CARRIER_ROLE;
            player.carrierRoleOptions = [];
            player.mixerTargetId = null;
            player.astralRoleLastUsedDay = {};
            player.sheriffShotsUsed = 0;
            player.sheriffLastShotDay = 0;
            player.roleRevealed = false;
            player.isCleaned = false;
            player.isCult = CULT_ROLE_NAMES.includes(player.role);
            player.isCultConverted = false;
            player.hasCultGun = false;
            player.ritualistRequiredGuesses = player.role === RITUALIST_ROLE
                ? getRitualistTargetCount(totalPlayers)
                : 0;
            player.ritualistGuessedPlayerIds = [];
            player.ritualistLastGuessNight = null;
            player.executionerTargetId = null;
            player.parasitePending = false;
            player.parasiteNightsRemaining = 0;
            player.parasiteSelectedBodyId = null;
            player.parasiteBodyId = null;
            player.parasiteBodyTaken = false;
            player.parasiteBodyRoleHidden = false;
            player.parasiteFakeRole = null;
        });

        room.players.filter(player => player.role === PARASITE_ROLE)
            .forEach(parasite => {
                parasite.parasiteFakeRole = chooseParasiteFakeRole(room.players);
            });

        room.players.filter(player => player.role === EXECUTIONER_ROLE)
            .forEach(executioner => chooseExecutionerTarget(room.players, executioner));

        const cultLeader = room.players.find(player => player.role === CULT_LEADER_ROLE && player.isAlive);
        if (cultLeader) cultLeader.hasCultGun = true;
        assignLovers(room, cfg.asikCount);
        refreshTriggerHainTargets(room);
        assignGuns(room);

        room.players.forEach(p => {
            if (!p.isBot) io.to(p.id).emit('yourRole', { role: p.role, isHain: p.isHain });
        });

        room.dayNumber = 1;
        room.trialCount = 0;
        room.mutedPlayerId = null;
        io.to(code).emit('gameStarted');
        io.to(code).emit('systemAnnounce', `[SİSTEM] ☀️ 1. Gün başladı! Toplam ${totalPlayers} oyuncu katıldı.`);
        startPhase(code, 'DAY', room.settings.dayTime);
        checkWinCondition(code);
    });

    socket.on('revealBaskan', ({ roomCode }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room) return;
        if (room.phase !== 'DAY' && room.phase !== 'VOTE') return socket.emit('errorMsg', 'Başkan sadece gündüz veya oylama sırasında kendini tanıtabilir!');
        if (room.dayNumber <= 1) return socket.emit('errorMsg', 'Başkan kendini 2. günden itibaren tanıtabilir!');

        const p = room.players.find(x => x.id === socket.id);
        if (p && p.isAlive && p.role === 'Başkan' && !p.isRevealed) {
            p.isRevealed = true;
            io.to(code).emit('systemAnnounce', `👑 [BAŞKAN] ${p.username} makamını açıklayarak kendini İFŞA ETTİ! Oy gücü artık 3!`);
            sendGameState(code);
        }
    });

    socket.on('azizPowerAction', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || !['DAY', 'VOTE'].includes(room.phase)) return;

        const actor = room.players.find(player => player.id === socket.id);
        const target = room.players.find(player => player.id === targetId);
        if (!canAzizUseDayPower(actor, target, room.phase)) {
            return socket.emit('errorMsg', 'Aziz Köylü gücünü gündüz bir kez yaşayan başka bir oyuncuya kullanabilirsin!');
        }

        applyAzizDayPower(actor, target, room.dayNumber, room.phase);
        io.to(code).emit('systemAnnounce', `✨ [AZİZ KÖYLÜ] ${target.username} aleyhine bu gündüz +2 kürsü oyu ve sanık olursa karar oylamasında +1 suçlu oyu eklendi.`);
        sendGameState(code);
    });

    socket.on('sheriffAction', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || !['DAY', 'VOTE'].includes(room.phase)) return;

        const actor = room.players.find(player => player.id === socket.id);
        if (!actor || !actor.isAlive || actor.role !== 'Şerif') return;
        if (!canSheriffShootOnDay(room.dayNumber)) {
            return socket.emit('errorMsg', 'Şerif ilk gün ateş edemez!');
        }
        if ((actor.sheriffShotsUsed || 0) >= 2) {
            return socket.emit('errorMsg', 'Şerif olarak toplam 2 ateş hakkını kullandın!');
        }
        if (actor.sheriffLastShotDay === room.dayNumber) {
            return socket.emit('errorMsg', 'Şerif olarak her gün yalnızca bir kez ateş edebilirsin!');
        }

        const target = room.players.find(player => player.id === targetId && player.isAlive && player.id !== actor.id);
        if (!target) return socket.emit('errorMsg', 'Yalnızca başka bir yaşayan oyuncuyu vurabilirsin!');
        if (target.hunterStand) return socket.emit('errorMsg', 'Avcı Köylü son direnişinde hedef alınamaz!');

        actor.sheriffShotsUsed = (actor.sheriffShotsUsed || 0) + 1;
        actor.sheriffLastShotDay = room.dayNumber;
        const outcome = getSheriffShotOutcome(actor, target);
        if (outcome.targetDies) {
            target.isAlive = false;
            target.roleHidden = Boolean(target.isCleaned);
            checkGunPass(room, target);
        }
        if (outcome.revealTargetRole) target.roleRevealed = true;
        const announcement = outcome.revealTargetRole
            ? `💥 ${target.username} adlı oyuncuya ateş edildi! Kundakçı olduğu ortaya çıktı ancak hayatta kaldı.`
            : hasAutomaticShield(target)
                ? `💥 ${target.username} adlı oyuncuya ateş edildi ancak özel kalkanı sayesinde hayatta kaldı.`
            : `💥 ${target.username} gündüz vakti vurularak öldü!`;
        io.to(code).emit('systemAnnounce', announcement);

        if (outcome.sheriffDies) {
            actor.isAlive = false;
            checkGunPass(room, actor);
            io.to(actor.id).emit('chatMessage', {
                sender: '[ŞERİF]',
                text: 'Masum bir köylüyü vurduğun için sen de öldün.',
                type: 'green'
            });
        } else {
            io.to(actor.id).emit('chatMessage', {
                sender: '[ŞERİF]',
                text: 'Ateş ettin; kimliğin diğer oyunculara açıklanmadı.',
                type: 'green'
            });
        }

        propagateLoverDeaths(room);
        prepareCarrierTransformation(room);
        sendGameState(code);
        checkWinCondition(code);
    });

    socket.on('suikastAction', ({ roomCode, targetId, guessedRole }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || (room.phase !== 'DAY' && room.phase !== 'VOTE')) return;
        if (room.dayNumber <= 1) return socket.emit('errorMsg', 'Suikast eylemi 2. günden itibaren yapılabilir!');

        const actor = room.players.find(p => p.id === socket.id);
        if (!actor || !actor.isAlive || actor.role !== 'Suikastçi' || actor.hasAssassinated) return;

        const target = room.players.find(p => p.id === targetId);
        if (!target || !target.isAlive) return;
        if (target.hunterStand) return socket.emit('errorMsg', 'Avcı Köylü son direnişinde hedef alınamaz!');

        actor.hasAssassinated = true;

        if (target.role === guessedRole) {
            target.isAlive = false;
            target.roleHidden = true;
            io.to(code).emit('systemAnnounce', `💀 [SUİKAST] ${target.username} gündüz vakti suikaste uğrayarak öldü! Rolü: GİZLİ`);
            checkGunPass(room, target);
        } else if (target.role !== guessedRole) {
            actor.isAlive = false;
            io.to(code).emit('systemAnnounce', `💀 [SUİKAST] ${actor.username} yanlış tahminde bulunarak intihar etti! Rolü: Suikastçi`);
            checkGunPass(room, actor);
        }

        propagateLoverDeaths(room);
        prepareCarrierTransformation(room);
        sendGameState(code);
        checkWinCondition(code);
    });

    socket.on('hirsizAction', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || (room.phase !== 'DAY' && room.phase !== 'VOTE')) return;
        if (room.dayNumber <= 1) return socket.emit('errorMsg', 'Hırsız eylemi 2. günden itibaren yapılabilir!');

        const actor = room.players.find(p => p.id === socket.id);
        if (!actor || !actor.isAlive || actor.role !== 'Hırsız' || actor.hasStolen) return;

        const target = room.players.find(p => p.id === targetId);
        if (!target || !target.isAlive || target.id === socket.id) return;
        if (target.hunterStand) return socket.emit('errorMsg', 'Avcı Köylü son direnişinde hedef alınamaz!');
        actor.hasStolen = true;
        const stolenRole = target.role;

        target.isAlive = false;
        target.roleHidden = true;
        io.to(code).emit('systemAnnounce', `💀 [HIRSIZ] ${target.username} gündüz vakti vuruldu! Rolü: GİZLİ`);
        checkGunPass(room, target);

        actor.role = stolenRole;
        actor.isHain = Boolean(target.isHain);
        actor.eziciPatronStage = stolenRole === EZICI_PATRON_ROLE ? getEziciPatronStage(target) : 1;
        actor.isCult = Boolean(actor.isCult || target.isCult);
        actor.isCultConverted = Boolean(actor.isCultConverted || target.isCultConverted);
        if (stolenRole === 'Müttefik') {
            actor.allyTargetId = target.allyTargetId;
            actor.allyProtectUses = target.allyProtectUses;
            actor.allyProtectDisabled = false;
            target.allyProtectDisabled = true;
        }
        if (stolenRole === CARRIER_ROLE) {
            actor.isSick = target.isSick;
            actor.carrierRoleOptions = target.carrierRoleOptions || [];
        }
        if (stolenRole === RITUALIST_ROLE) {
            actor.ritualistRequiredGuesses = target.ritualistRequiredGuesses;
            actor.ritualistGuessedPlayerIds = [...(target.ritualistGuessedPlayerIds || [])];
            actor.ritualistLastGuessNight = target.ritualistLastGuessNight;
        }
        actor.executionerTargetId = stolenRole === EXECUTIONER_ROLE ? target.executionerTargetId : null;
        actor.ammo = stolenRole === 'Vigilante' ? 3 : 0;
        actor.sheriffShotsUsed = 0;
        actor.sheriffLastShotDay = 0;
        actor.hasGun = false;
        if (target.isDoused) {
            actor.isDoused = true;
            target.isDoused = false;
            io.to(actor.id).emit('chatMessage', { sender: '[KUNDAKÇI]', text: '🔥 Çaldığın kişinin evi yağlanmıştı! Artık yağlandığını biliyorsun.', type: 'green' });
        }
        assignGuns(room);
        prepareCarrierTransformation(room);
        io.to(actor.id).emit('yourRole', { role: actor.role, isHain: actor.isHain });
        io.to(actor.id).emit('systemAnnounce', `[SİSTEM] 🎭 ${target.username} adlı kişinin rolünü çaldın! Yeni rolün: ${stolenRole}`);

        propagateLoverDeaths(room);
        sendGameState(code);
        checkWinCondition(code);
    });

    socket.on('carrierRoleAction', ({ roomCode, role }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const carrier = room && room.players.find(player => player.id === socket.id);
        if (!room || (room.phase !== 'DAY' && room.phase !== 'VOTE') || !carrier) return;
        if (!carrier.isAlive) return socket.emit('errorMsg', 'Ölü Taşıyıcı rol seçemez!');
        if (!transformCarrier(room, carrier, role)) return socket.emit('errorMsg', 'Bu rol Taşıyıcı için kullanılabilir değil!');
        sendGameState(code);
        checkWinCondition(code);
    });

    socket.on('hunterAction', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const hunter = room && room.players.find(p => p.id === socket.id);
        if (!room || room.phase !== 'DAY' || !hunter || !hunter.hunterStand || room.hunterStand?.playerId !== hunter.id) return;
        if (Date.now() > room.hunterStand.expiresAt || hunter.hunterStandUsed) return;

        const target = room.players.find(p => p.id === targetId && p.isAlive);
        if (!target || target.id === hunter.id) return;
        hunter.hunterStandUsed = true;
        if (hasAutomaticShield(target)) {
            const protection = target.role === 'Kundakçı' ? 'Kundakçı' : isCarrierShieldActive(target) ? 'hastalık kalkanı' : 'özel kalkanı';
            io.to(code).emit('systemAnnounce', `🎯 [AVCI] ${hunter.username}, ${target.username} kişisine ateş etti ancak ${protection} sayesinde hedef ölmedi!`);
        } else {
            target.isAlive = false;
            target.roleHidden = Boolean(target.isCleaned);
            checkGunPass(room, target);
            const roleLabel = target.roleHidden ? 'GİZLİ' : getDeadRoleLabel(target);
            io.to(code).emit('systemAnnounce', `🎯 [AVCI] ${hunter.username}, ${target.username} kişisine ateş etti! Hedefin rolü: ${roleLabel}`);
        }
        hunter.hunterStand = false;
        room.hunterStand = null;
        propagateLoverDeaths(room);
        sendGameState(code);
        checkWinCondition(code);
    });

    socket.on('mixerAliasAction', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const actor = room && room.players.find(player => player.id === socket.id);
        if (!room || !['DAY', 'VOTE', 'DEFENSE', 'JUDGMENT'].includes(room.phase) ||
            !actor || !actor.isAlive || actor.role !== MIXER_HAIN_ROLE) return;

        const target = room.players.find(player => player.id === targetId && player.isAlive);
        if (!target) return socket.emit('errorMsg', 'Yalnızca yaşayan bir oyuncuyu seçebilirsin!');
        actor.mixerTargetId = target.id;
        sendGameState(code);
    });

    socket.on('sendMessage', ({ roomCode, text }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || !text || !text.trim()) return;

        const sender = room.players.find(p => p.id === socket.id);
        if (!sender) return;
        const isHunterInStand = canHunterSpeakPublicly(sender, room);

        if (sender.parasiteBodyTaken || (!sender.isAlive && sender.role === PARASITE_ROLE)) {
            return socket.emit('errorMsg', 'Bu oyuncu ölü sohbetine yazamaz.');
        }

        if (room.mutedPlayerId === socket.id && room.phase !== 'NIGHT') {
            return socket.emit('errorMsg', '🤐 Gece Susturucu tarafından susturuldunuz! Bugün konuşamazsınız.');
        }

        if (!sender.isAlive && !isHunterInStand) {
            if (sender.role === 'Müttefik') return socket.emit('errorMsg', 'Ölü Müttefik yalnızca gece koruma yapabilir.');
            const deads = room.players.filter(p => !p.isAlive && !p.parasiteBodyTaken);
            deads.forEach(p => io.to(p.id).emit('chatMessage', { sender: sender.username, text, type: 'dead' }));
            
            const mediums = room.players.filter(p => p.isAlive && p.role === 'Medyum');
            mediums.forEach(m => io.to(m.id).emit('chatMessage', { sender: `🔮 ${sender.username}`, text, type: 'dead' }));
            const listeners = room.players.filter(p => p.isAlive && p.role === 'Duyucu Hain');
            listeners.forEach(listener => io.to(listener.id).emit('chatMessage', { sender: sender.username, text, type: 'dead' }));
            return;
        }

        if (sender.role === 'Duyucu Hain' && text.startsWith('/ölüler ') && room.phase !== 'NIGHT') {
            return socket.emit('errorMsg', 'Ölülerle sohbet yalnızca gece yapılabilir!');
        }

        if (text.startsWith('/fısıltı ')) {
            if (room.phase === 'NIGHT') return socket.emit('errorMsg', 'Gece vakti fısıldaşamazsınız!');
            const content = text.substring(9).trim();
            const firstSpace = content.indexOf(' ');
            if (firstSpace === -1) return socket.emit('errorMsg', 'Kullanım: /fısıltı [İsim] [Mesaj]');

            const targetName = content.substring(0, firstSpace).trim();
            const whisperMsg = content.substring(firstSpace + 1).trim();

            const targetPlayer = room.players.find(p => p.username.toLowerCase() === targetName.toLowerCase());

            if (!targetPlayer) return socket.emit('errorMsg', `"${targetName}" isimli oyuncu bulunamadı!`);
            if (!targetPlayer.isAlive) return socket.emit('errorMsg', 'Ölü bir oyuncuya fısıldayamazsınız!');
            if (targetPlayer.id === socket.id) return socket.emit('errorMsg', 'Kendinize fısıldayamazsınız!');

            socket.emit('chatMessage', { sender: `Sen ➔ ${targetPlayer.username} (Fısıltı)`, text: whisperMsg, type: 'whisper' });
            io.to(targetPlayer.id).emit('chatMessage', { sender: `${sender.username} (Fısıltı)`, text: whisperMsg, type: 'whisper' });

            const spies = room.players.filter(p => p.role === 'Casus' && p.id !== socket.id && p.id !== targetPlayer.id);
            spies.forEach(spy => {
                io.to(spy.id).emit('chatMessage', { sender: `🕵️ ${sender.username} ➔ ${targetPlayer.username}`, text: whisperMsg, type: 'spy' });
            });
            const duyucus = room.players.filter(p => p.isAlive && p.role === 'Duyucu Hain' && p.id !== socket.id);
            duyucus.forEach(duyucu => {
                io.to(duyucu.id).emit('chatMessage', { sender: `👂 ${sender.username} ➔ ${targetPlayer.username}`, text: whisperMsg, type: 'spy' });
            });
            return;
        }

        if (room.phase === 'NIGHT') {
            if (text.startsWith('/tarikat ')) {
                if (!sender.isCult) return socket.emit('errorMsg', 'Tarikat sohbetine yalnızca tarikat üyeleri erişebilir!');
                const cultText = text.substring(9).trim();
                if (!cultText) return;
                room.players.filter(player => player.isAlive && isCultPlayer(player)).forEach(player => {
                    io.to(player.id).emit('chatMessage', { sender: sender.username, text: cultText, type: 'cult' });
                });
                sendNightChatToSpies(room, cultText);
                return;
            }
            if (sender.isLover && text.startsWith('/aşıklar ')) {
                const loverText = text.substring(9).trim();
                if (!loverText) return;
                const partner = room.players.find(player => player.id === sender.loverPartnerId && player.isAlive);
                if (partner) io.to(partner.id).emit('chatMessage', { sender: sender.username, text: loverText, type: 'lover' });
                socket.emit('chatMessage', { sender: sender.username, text: loverText, type: 'lover' });
                sendNightChatToSpies(room, loverText);
                return;
            }
            if (sender.isLover && isHainPlayer(sender) && sender.role !== LOST_HAIN_ROLE && text.startsWith('/hainler ')) {
                const hainText = text.substring(9).trim();
                if (!hainText) return;
                room.players.filter(player => player.isAlive && isHainPlayer(player) && player.role !== LOST_HAIN_ROLE).forEach(player => {
                    io.to(player.id).emit('chatMessage', { sender: sender.username, text: hainText, type: 'hain' });
                });
                sendNightChatToSpies(room, hainText);
                return;
            }
            if (sender.role === 'Duyucu Hain' && text.startsWith('/hainler ')) {
                const hainText = text.substring(9).trim();
                if (!hainText) return;
                room.players.filter(p => p.isAlive && isHainPlayer(p) && p.role !== LOST_HAIN_ROLE).forEach(p => io.to(p.id).emit('chatMessage', { sender: sender.username, text: hainText, type: 'hain' }));
                sendNightChatToSpies(room, hainText);
                return;
            }
            if (sender.role === ARAYA_SIZAN_ROLE && text.startsWith('/hainler ')) {
                const hainText = text.substring(9).trim();
                if (!hainText) return;
                room.players.filter(player => player.isAlive && isHainPlayer(player) && player.role !== LOST_HAIN_ROLE).forEach(player => {
                    io.to(player.id).emit('chatMessage', { sender: sender.username, text: hainText, type: 'hain' });
                });
                sendNightChatToSpies(room, hainText);
                return;
            }
            if (sender.role === 'Duyucu Hain' && text.startsWith('/ölüler ')) {
                const deadText = text.substring(8).trim();
                if (!deadText) return;
                room.players.filter(p => !p.isAlive).forEach(p => io.to(p.id).emit('chatMessage', { sender: 'Gizemli Hain', text: deadText, type: 'dead' }));
                socket.emit('chatMessage', { sender: 'Duyucu', text: deadText, type: 'dead' });
                return;
            }
            if (sender.role === LOST_HAIN_ROLE) {
                return socket.emit('errorMsg', 'Kayıp Hain olarak hain sohbetine erişemezsin.');
            }
            if (isHainPlayer(sender)) {
                const hains = room.players.filter(p => isHainPlayer(p) && p.role !== LOST_HAIN_ROLE);
                hains.forEach(p => io.to(p.id).emit('chatMessage', { sender: sender.username, text, type: 'hain' }));
                sendNightChatToSpies(room, text);
            } else if (sender.role === 'Duyucu Hain') {
                room.players.filter(p => !p.isAlive).forEach(p => io.to(p.id).emit('chatMessage', { sender: 'Duyucu', text, type: 'dead' }));
            } else {
                socket.emit('errorMsg', 'Gece genel sohbet kapalıdır!');
            }
            return;
        }

        if (sender.role === MIXER_HAIN_ROLE && ['DAY', 'VOTE', 'DEFENSE', 'JUDGMENT'].includes(room.phase)) {
            const alias = room.players.find(player => player.id === sender.mixerTargetId)?.username || sender.username;
            buildMixerChatDeliveries(room.players, sender, text, alias).forEach(({ playerId, message }) => {
                io.to(playerId).emit('chatMessage', message);
            });
            return;
        }

        io.to(code).emit('chatMessage', { sender: sender.username, text, type: 'general' });
    });

    socket.on('spyListenChoice', ({ roomCode, listen }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || !['DAY', 'VOTE', 'DEFENSE', 'JUDGMENT'].includes(room.phase)) return;

        const spy = room.players.find(player => player.id === socket.id);
        const error = selectSpyListening(spy, room.dayNumber, listen);
        if (error) return socket.emit('errorMsg', error);
        if (listen) {
            socket.emit('chatMessage', {
                sender: '[CASUS]',
                text: `Bu gece sohbetleri dinleyeceksin. Kalan hak: ${spy.spyListenUses}.`,
                type: 'spy'
            });
        } else {
            socket.emit('chatMessage', {
                sender: '[CASUS]',
                text: 'Bu gece sohbetleri dinlemeyeceksin.',
                type: 'spy'
            });
        }
        sendGameState(code);
    });

    socket.on('castVote', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || room.phase !== 'VOTE') return;

        const voter = room.players.find(p => p.id === socket.id);
        if (voter && voter.isAlive && voter.role !== LOST_HAIN_ROLE) {
            room.votes[socket.id] = targetId;
            const targetPlayer = room.players.find(p => p.id === targetId);
            const targetName = targetId === 'PAS' ? 'PAS' : (targetPlayer ? targetPlayer.username : 'Bilinmeyen');
            socket.emit('actionConfirmed', { targetId, targetName });
        }
    });

    socket.on('castJudgment', ({ roomCode, verdict }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || room.phase !== 'JUDGMENT') return;

        const voter = room.players.find(p => p.id === socket.id);
        if (voter && voter.isAlive && socket.id !== room.defendantId) {
            room.judgmentVotes[socket.id] = verdict;
            socket.emit('judgmentConfirmed', verdict);
        }
    });

    socket.on('parasiteBodyAction', ({ roomCode, targetId } = {}) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || room.phase !== 'NIGHT') return;

        const parasite = room.players.find(player => player.id === socket.id);
        const target = room.players.find(player => player.id === targetId);
        if (!canParasiteChooseBody(parasite, target)) {
            return socket.emit('errorMsg', 'Parazit olarak yalnızca yaşayan bir oyuncunun bedenini seçebilirsin!');
        }
        if (parasite.parasiteSelectedBodyId) {
            return socket.emit('errorMsg', 'Bu gece beden seçimini zaten yaptın; sonuç gün doğumunda uygulanacak.');
        }

        parasite.parasiteSelectedBodyId = target.id;
        socket.emit('systemAnnounce', `[SİSTEM] 🕯️ ${target.username} adlı kişiyi seçtin. Beden değiştirme gün doğumunda uygulanacak.`);
        sendGameState(code);
    });

    socket.on('nightAction', ({ roomCode, targetId, actionType, category }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        if (!room || room.phase !== 'NIGHT') return;

        const actor = room.players.find(p => p.id === socket.id);
        if (actor && (actor.isAlive || actor.role === 'Melek' || actor.role === 'Müttefik')) {
            if (actor.role === EZICI_PATRON_ROLE && getEziciPatronStage(actor) < 2) {
                return socket.emit('errorMsg', 'Ezici Patron 1. aşamada gece eylemi yapamaz!');
            }
            if (actor.role === RITUALIST_ROLE) {
                return socket.emit('errorMsg', 'Ritüelci yalnızca rol tahmini yapabilir!');
            }
            if (actor.role === PARASITE_ROLE) return;
            if (actor.hasCultGun) {
                return socket.emit('errorMsg', 'Tarikat silahı sende olduğu için normal gece rolünü kullanamazsın!');
            }
            if (!actor.isAlive && actor.role === 'Müttefik' && actionType !== 'ALLY_PROTECT') {
                return socket.emit('errorMsg', 'Ölü Müttefik yalnızca müttefikini koruyabilir!');
            }
            if (actionType === 'PASS') {
                const existingAction = room.nightActions[socket.id];
                if (actor.role === 'Jester' && existingAction?.actionType === 'JESTER_SHIELD') {
                    actor.jesterShield = Math.min(1, actor.jesterShield + 1);
                }
                delete room.nightActions[socket.id];
                room.nightActionPasses[socket.id] = true;
                return socket.emit('actionConfirmed', { targetId: null, targetName: 'Saldırı iptal edildi' });
            }
            if (actionType === 'DETECTIVE' && actor.role !== 'Dedektif') {
                return socket.emit('errorMsg', 'Bu gece eylemini yalnızca Dedektif kullanabilir!');
            }
            if (actor.role === 'Dedektif') {
                const target = room.players.find(player => player.id === targetId && player.isAlive && player.id !== actor.id);
                if (actionType !== 'DETECTIVE' || !Object.hasOwn(DETECTIVE_CATEGORIES, category)) {
                    return socket.emit('errorMsg', 'Önce araştırma kategorisini seçmelisin!');
                }
                if (!target) return socket.emit('errorMsg', 'Dedektif yalnızca başka bir yaşayan oyuncuyu sorgulayabilir!');
            }
            if (actor.role === CLEANER_ROLE && !actor.hasGun) {
                const target = room.players.find(player => player.id === targetId && player.isAlive && player.id !== actor.id);
                if (actionType !== 'CLEAN' || !target) {
                    return socket.emit('errorMsg', 'Temizlikçi olarak başka bir yaşayan oyuncunun evini temizlemelisin!');
                }
            }
            if (actor.role === CLEANER_ROLE && actor.hasGun && actionType === 'CLEAN') {
                return socket.emit('errorMsg', 'Silah sende; bu gece yalnız saldırı yapabilirsin!');
            }
            if (['Düz Köylü', 'Medyum', 'Casus', 'Başkan', 'Avcı Köylü', 'Şerif'].includes(actor.role)) return;
            if (actor.role === 'Hırsız') return socket.emit('errorMsg', 'Hırsız gece eylemi yapamaz!');
            if (actor.role === EXECUTIONER_ROLE) return;
            if (actor.role === EZICI_PATRON_ROLE) {
                const target = room.players.find(player => player.id === targetId && player.isAlive && player.id !== actor.id);
                if (!target) return socket.emit('errorMsg', 'Başka bir yaşayan oyuncuyu hedeflemelisin!');
            }
            if (actor.role === AZIZ_ROLE) {
                const target = room.players.find(player => player.id === targetId && player.isAlive && player.id !== actor.id);
                if (!target) return socket.emit('errorMsg', 'Aziz Köylü olarak başka bir yaşayan oyuncunun evine gitmelisin!');
            }
            if (actor.role === 'Necromancer' && !actor.hasGun) {
                return socket.emit('errorMsg', 'Silahın yoksa Necromancer olarak yalnızca ölü rol gücünü kullanabilirsin!');
            }
            if (actor.role === 'Melek') {
                if (actor.isAlive) return socket.emit('errorMsg', 'Melek yalnızca öldükten sonra koruma yapabilir!');
                const target = room.players.find(player => player.id === targetId && player.isAlive);
                if (!target) return socket.emit('errorMsg', 'Melek yalnızca yaşayan bir oyuncuyu koruyabilir!');
            }
            if (actor.role === 'Müttefik') {
                const target = room.players.find(player => player.id === targetId && player.isAlive);
                if (actionType && actionType !== 'ALLY_PROTECT') return socket.emit('errorMsg', 'Müttefik yalnızca koruma yapabilir!');
                if (!target) return socket.emit('errorMsg', 'Yalnızca yaşayan bir oyuncuyu seçebilirsin!');
                if (actor.allyProtectDisabled) return socket.emit('errorMsg', 'Bu Müttefik rolü Hırsız tarafından alındığı için koruma yapamaz!');
                if (!actor.isAlive && target.id === actor.id) return socket.emit('errorMsg', 'Ölü Müttefik kendini koruyamaz!');
                if (room.dayNumber === 1 && actor.allyTargetId) return socket.emit('errorMsg', 'Müttefikini zaten seçtin!');
                if (room.dayNumber > 1 && (!actor.allyTargetId || actor.allyTargetId !== targetId)) {
                    return socket.emit('errorMsg', 'Yalnızca seçtiğin müttefikini koruyabilirsin!');
                }
                if (actor.allyProtectUses >= getAllyProtectionLimit(room.startingPlayerCount || room.players.length)) {
                    return socket.emit('errorMsg', 'Müttefikini koruma hakkın kalmadı!');
                }
            }
            if (actor.role === 'Jester') {
                if (actionType !== 'JESTER_SHIELD' || targetId !== actor.id) return socket.emit('errorMsg', 'Jester yalnızca kendi evinde kalkan açabilir!');
                if (actor.jesterShield <= 0) return socket.emit('errorMsg', 'Kalkan hakkın kalmadı!');
            }
            if (actor.role === 'Düz Hain' && !actor.hasGun) {
                return socket.emit('errorMsg', 'Silahın yoksa Düz Hain olarak gece saldırısı yapamazsın!');
            }
            if (actor.role === MIXER_HAIN_ROLE && !actor.hasGun) {
                return socket.emit('errorMsg', 'Silahın yoksa Karıştırıcı Hain olarak gece saldırısı yapamazsın!');
            }
            if (actor.role === 'Büyücü Hain' && !actor.hasGun) {
                return socket.emit('errorMsg', 'Silahın yoksa Büyücü Hain olarak saldırı yapamazsın; büyü gücünü kullanmalısın!');
            }
            if (actor.role === 'Suikastçi' && !actor.hasGun) {
                return socket.emit('errorMsg', 'Silahın yoksa gece eylemi yapamazsın!');
            }
            if (actor.role === TRIGGER_HAIN_ROLE && !actor.hasGun) {
                const target = room.players.find(player =>
                    player.id === targetId && player.isAlive && player.id !== actor.id
                );
                if (!actor.triggerHainTargetRole) {
                    return socket.emit('errorMsg', 'Tetikçi Hain için yaşayan hain olmayan bir hedef rol bulunmuyor!');
                }
                if (actionType !== 'TRIGGER_HAIN' || !target) {
                    return socket.emit('errorMsg', 'Tetikçi Hain olarak başka bir yaşayan oyuncuyu hedeflemelisin!');
                }
            }
            if (actor.role === TRIGGER_HAIN_ROLE && actor.hasGun && actionType === 'TRIGGER_HAIN') {
                return socket.emit('errorMsg', 'Silah sende; bu gece normal saldırı yapmalısın!');
            }
            if (actor.role === TRIGGER_HAIN_ROLE && actor.hasGun) {
                const target = room.players.find(player =>
                    player.id === targetId && player.isAlive && player.id !== actor.id
                );
                if (!target) return socket.emit('errorMsg', 'Başka bir yaşayan oyuncuyu hedeflemelisin!');
            }
            if (actor.role === 'Ninja Hain' && actionType !== 'NINJA' && !actor.hasGun) {
                return socket.emit('errorMsg', 'Silahın yoksa normal saldırı yapamazsın; Ninja yeteneğini kullanabilirsin!');
            }
            if (actor.role === 'Gölge Ajanı' && !actor.hasGun && actionType !== 'SHADOW') {
                return socket.emit('errorMsg', 'Silahın yoksa Gölge Ajanı olarak saldırı yapamazsın; rolünü öğrenme yeteneğini kullanmalısın!');
            }
            if (actor.role === 'Susturucu' && !actor.hasGun && actionType !== 'SILENCE') {
                return socket.emit('errorMsg', 'Silahın yoksa Susturucu olarak saldırı yapamazsın; susturma yeteneğini kullanmalısın!');
            }
            if (actor.role === 'Duyucu Hain' && !actor.hasGun) {
                return socket.emit('errorMsg', 'Silahın yoksa Duyucu Hain olarak gece saldırısı yapamazsın!');
            }
            if (actor.role === 'Vigilante' && actor.ammo <= 0) {
                return socket.emit('errorMsg', 'Mermin kalmadı!');
            }
            if (actor.role === 'Ninja Hain' && actionType === 'NINJA' && actor.ninjaUsed) {
                return socket.emit('errorMsg', 'Ninja yeteneğini zaten kullandın!');
            }
            if (actor.role === 'Ninja Hain' && actionType === 'NINJA' && targetId === actor.id) {
                return socket.emit('errorMsg', 'Kendi evini seçemezsin!');
            }
            if (actionType === 'LOVER_PROTECT') {
                const partner = room.players.find(player => player.id === actor.loverPartnerId && player.isAlive);
                if (!actor.isLover || !partner || partner.id !== targetId) return socket.emit('errorMsg', 'Yalnızca yaşayan aşığını koruyabilirsin!');
                if (room.loverShieldUsed) return socket.emit('errorMsg', 'Aşık koruması zaten kullanıldı!');
            }

            const existingNightAction = room.nightActions && room.nightActions[socket.id];
            if (!canUseAdditionalNightAction(actor, actionType, existingNightAction)) {
                return socket.emit('errorMsg', 'Aşık olarak aynı gece iki farklı gece eylemi kullanamazsın!');
            }
            
            if (!room.nightActions) room.nightActions = {};
            if (actor.role === 'Ninja Hain' && actionType === 'NINJA') actor.ninjaUsed = true;
            if (actor.role === 'Jester') actor.jesterShield--;
            room.nightActions[socket.id] = { role: actor.role, targetId, actionType, category };

            const targetPlayer = room.players.find(p => p.id === targetId);
            const targetName = targetId === 'IGNITE' ? '🔥 HERKESİ YAK' : (targetPlayer ? targetPlayer.username : 'Bilinmeyen');
            socket.emit('actionConfirmed', { targetId, targetName });
        }
    });

    socket.on('ritualistGuessAction', ({ roomCode, targetId, guessedRole } = {}) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const actor = room && room.players.find(player => player.id === socket.id);
        if (!room || room.phase !== 'NIGHT' || !actor || !actor.isAlive || actor.role !== RITUALIST_ROLE) return;
        if (actor.hasCultGun) return socket.emit('errorMsg', 'Tarikat silahı sende olduğu için Ritüelci yeteneğini kullanamazsın!');
        if (actor.ritualistLastGuessNight === room.dayNumber) {
            return socket.emit('errorMsg', 'Bu gece zaten bir rol tahmini yaptın!');
        }
        if (!CONFIGURABLE_ROLE_NAMES.includes(guessedRole)) {
            return socket.emit('errorMsg', 'Tahmin edilecek geçerli bir rol seçmelisin!');
        }

        const target = room.players.find(player => player.id === targetId && player.isAlive && player.id !== actor.id);
        if (!target) return socket.emit('errorMsg', 'Yalnızca başka bir yaşayan oyuncuyu hedefleyebilirsin!');
        if ((actor.ritualistGuessedPlayerIds || []).includes(target.id)) {
            return socket.emit('errorMsg', 'Bu oyuncunun rolünü daha önce doğru tahmin ettin!');
        }

        if (!room.nightActions) room.nightActions = {};
        actor.ritualistLastGuessNight = room.dayNumber;
        room.nightActions[actor.id] = {
            role: RITUALIST_ROLE,
            actionType: 'RITUALIST_GUESS',
            targetId: target.id,
            guessedRole
        };
        socket.emit('actionConfirmed', { targetId, targetName: target.username });
        sendGameState(code);
    });

    socket.on('cleanerAction', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const cleaner = room && room.players.find(player => player.id === socket.id);
        if (!room || room.phase !== 'NIGHT' || !cleaner || cleaner.role !== CLEANER_ROLE) return;
        if (cleaner.hasGun) return socket.emit('errorMsg', 'Silah sende; bu gece yalnız saldırı yapabilirsin!');

        const target = room.players.find(player => player.id === targetId);
        if (!canCleanerCleanTarget(cleaner, target)) {
            return socket.emit('errorMsg', 'Temizlenecek hedef artık hayatta değil veya geçerli değil.');
        }

        room.nightActions[cleaner.id] = { role: cleaner.role, targetId: target.id, actionType: 'CLEAN' };
        socket.emit('actionConfirmed', { targetId, targetName: target.username });
    });

    socket.on('cultAction', ({ roomCode, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const actor = room && room.players.find(player => player.id === socket.id);
        if (!room || room.phase !== 'NIGHT' || !actor || !actor.isAlive) return;

        const actionMode = getCultActionMode(actor, room.dayNumber);
        if (!actionMode) return socket.emit('errorMsg', 'Bu gece tarikat silahını kullanamazsın!');
        const target = room.players.find(player => player.id === targetId && player.isAlive && player.id !== actor.id);
        if (!target) return socket.emit('errorMsg', 'Başka bir yaşayan oyuncuyu seçmelisin!');
        if (actionMode === 'KILL' && isCultPlayer(target)) {
            return socket.emit('errorMsg', 'Tarikat üyelerini hedef alamazsın!');
        }

        room.nightActions[socket.id] = {
            role: actor.role,
            targetId,
            actionType: actionMode === 'CONVERT' ? 'CULT_CONVERT' : 'CULT_ATTACK'
        };
        socket.emit('actionConfirmed', { targetId, targetName: target.username });
    });

    socket.on('wizardAction', ({ roomCode, powerRole, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const actor = room && room.players.find(p => p.id === socket.id);
        if (!room || room.phase !== 'NIGHT' || !actor || !actor.isAlive || actor.role !== 'Büyücü Hain') return;
        if (actor.hasCultGun) return socket.emit('errorMsg', 'Tarikat silahı sende olduğu için normal gece rolünü kullanamazsın!');
        if (actor.hasGun) return socket.emit('errorMsg', 'Silah sende; bu gece yalnız saldırı yapabilirsin!');
        if (!powerRole || !targetId) return socket.emit('errorMsg', 'Önce kontrol edilecek kişiyi ve hedefi seçin!');
        const controlled = room.players.find(p => p.id === powerRole && p.isAlive);
        const target = room.players.find(p => p.id === targetId && p.isAlive);
        if (!controlled || isHainPlayer(controlled) || controlled.id === actor.id) {
            return socket.emit('errorMsg', 'Bu kişi kontrol edilemez!');
        }
        if (controlled.role === EZICI_PATRON_ROLE && getEziciPatronStage(controlled) >= 4) {
            return socket.emit('errorMsg', '4. aşamadaki Ezici Patron büyüyle kontrol edilemez!');
        }
        if (!canWizardTarget(actor, controlled, target)) return socket.emit('errorMsg', 'Kendin veya kontrol ettiğin kişi hedef olamaz!');

        const existingNightAction = room.nightActions && room.nightActions[socket.id];
        if (!canUseAdditionalNightAction(actor, 'WIZARD', existingNightAction)) {
            return socket.emit('errorMsg', 'Aşık olarak aynı gece iki farklı gece eylemi kullanamazsın!');
        }

        room.nightActions[socket.id] = { role: actor.role, actionType: 'WIZARD', targetId, controlledId: controlled.id, controlledRole: controlled.role, noVisit: true };
        socket.emit('actionConfirmed', { targetId, targetName: target.username });
    });

    socket.on('necromancerAction', ({ roomCode, sourceId, targetId }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const actor = room && room.players.find(p => p.id === socket.id);
        if (!room || room.phase !== 'NIGHT' || !actor || !actor.isAlive || actor.role !== 'Necromancer') return;
        if (actor.hasCultGun) return socket.emit('errorMsg', 'Tarikat silahı sende olduğu için normal gece rolünü kullanamazsın!');
        if (actor.hasGun) return socket.emit('errorMsg', 'Silah sende; bu gece yalnız saldırı yapabilirsin!');

        const source = room.players.find(player => player.id === sourceId);
        const target = room.players.find(player => player.id === targetId && player.isAlive);
        if (!source || source.isAlive || !NECROMANCER_SOURCE_ROLES.includes(source.role)) {
            return socket.emit('errorMsg', 'Bu ölü rol Necromancer tarafından kullanılamaz!');
        }

        if (!target) return socket.emit('errorMsg', 'Yalnızca yaşayan bir hedef seçebilirsin!');
        if (source.role === 'Ninja Hain' && source.ninjaUsed) {
            return socket.emit('errorMsg', 'Ölü Ninja Hain yeteneğini zaten kullandı!');
        }

        const existingNightAction = room.nightActions && room.nightActions[socket.id];
        if (!canUseAdditionalNightAction(actor, 'NECROMANCER', existingNightAction)) {
            return socket.emit('errorMsg', 'Aşık olarak aynı gece iki farklı gece eylemi kullanamazsın!');
        }

        Object.entries(room.nightActions || {}).forEach(([astralId, astralAction]) => {
            if (astralAction.actionType !== 'ASTRAL' || astralAction.role !== source.role) return;
            const astral = room.players.find(player => player.id === astralId);
            const astralSource = room.players.find(player => player.id === astralAction.controlledSourceId);
            if (astralSource && astralAction.role === 'Vigilante') astralSource.ammo++;
            if (astral) {
                if (astralAction.previousAstralRoleUseDay == null) delete astral.astralRoleLastUsedDay[source.role];
                else astral.astralRoleLastUsedDay[source.role] = astralAction.previousAstralRoleUseDay;
                io.to(astral.id).emit('errorMsg', 'Bu gece aynı ölü rolü Necromancer kullandığı için Astral eylemin iptal edildi.');
            }
            delete room.nightActions[astralId];
        });

        if (source.role === 'Vigilante' && source.ammo <= 0) {
            return socket.emit('errorMsg', 'Ölü Vigilante artık mermi taşımıyor!');
        }

        if (source.role === 'Vigilante') source.ammo--;
        if (source.role === 'Ninja Hain') source.ninjaUsed = true;
        room.nightActions[socket.id] = {
            role: source.role,
            actionType: 'NECROMANCER',
            targetId,
            controlledBy: socket.id,
            controlledRole: source.role,
            controlledSourceId: source.id
        };
        socket.emit('actionConfirmed', { targetId, targetName: target.username });
        sendGameState(code);
    });

    socket.on('astralAction', ({ roomCode, sourceId, targetId, category }) => {
        const code = (roomCode || socket.roomCode || '').trim().toUpperCase();
        const room = rooms[code];
        const actor = room && room.players.find(player => player.id === socket.id);
        if (!room || room.phase !== 'NIGHT' || !actor || !actor.isAlive || actor.role !== 'Astral') return;
        if (actor.hasCultGun) return socket.emit('errorMsg', 'Tarikat silahı sende olduğu için normal gece rolünü kullanamazsın!');

        const source = room.players.find(player => player.id === sourceId);
        const target = room.players.find(player => player.id === targetId && player.isAlive);
        if (!source || source.isAlive || !ASTRAL_SOURCE_ROLES.includes(source.role)) {
            return socket.emit('errorMsg', 'Astral bu ölü rolü kullanamaz!');
        }
        if (!canAstralUseDetectiveCategory(source.role, category)) {
            return socket.emit('errorMsg', 'Astral, Dedektifin yalnızca "Silah taşıyor mu?" sorgusunu kullanabilir!');
        }
        if (!target) return socket.emit('errorMsg', 'Yalnızca yaşayan bir hedef seçebilirsin!');
        if (!canAstralUseRole(actor, source.role, room.dayNumber)) {
            return socket.emit('errorMsg', 'Astral aynı rolü kullanmadan önce bir gün beklemelisin!');
        }
        if (source.role === 'Vigilante' && source.ammo <= 0) {
            return socket.emit('errorMsg', 'Ölü Vigilante artık mermi taşımıyor!');
        }
        if (hasNecromancerRoleConflict(source.role, room.nightActions)) {
            return socket.emit('errorMsg', 'Bu gece aynı ölü rolü Necromancer kullandığı için Astral bu rolü kullanamaz!');
        }

        const existingNightAction = room.nightActions && room.nightActions[socket.id];
        if (!canUseAdditionalNightAction(actor, 'ASTRAL', existingNightAction)) {
            return socket.emit('errorMsg', 'Aşık olarak aynı gece iki farklı gece eylemi kullanamazsın!');
        }

        if (!room.nightActions) room.nightActions = {};
        if (!actor.astralRoleLastUsedDay) actor.astralRoleLastUsedDay = {};
        const previousAstralRoleUseDay = actor.astralRoleLastUsedDay[source.role];
        actor.astralRoleLastUsedDay[source.role] = room.dayNumber;
        if (source.role === 'Vigilante') source.ammo--;
        room.nightActions[socket.id] = {
            role: source.role,
            actionType: 'ASTRAL',
            targetId,
            controlledBy: socket.id,
            controlledRole: source.role,
            controlledSourceId: source.id,
            detectiveCategory: source.role === 'Dedektif' ? 'weapon' : null,
            previousAstralRoleUseDay
        };
        socket.emit('actionConfirmed', { targetId, targetName: target.username });
        sendGameState(code);
    });

    socket.on('disconnect', () => {
        const code = socket.roomCode;
        if (code && rooms[code]) {
            rooms[code].players = rooms[code].players.filter(p => p.id !== socket.id);
            if (socket.id === rooms[code].hostId && rooms[code].players.length > 0) {
                rooms[code].hostId = rooms[code].players[0].id;
                rooms[code].players[0].isHost = true;
            }
            io.to(code).emit('updatePlayerList', rooms[code].players);
        }
    });
});

function startPhase(roomCode, phase, seconds) {
    const room = rooms[roomCode];
    if (!room) return;

    if (room.timer) clearInterval(room.timer);

    if (phase !== 'DAY' && room.hunterStand) {
        const hunter = room.players.find(player => player.id === room.hunterStand.playerId);
        if (hunter) hunter.hunterStand = false;
        room.hunterStand = null;
    }
    room.phase = phase;
    room.timeLeft = phase === 'DAY' && room.hunterStand ? seconds + 20 : seconds;

    if (phase === 'NIGHT') {
        room.players.filter(player =>
            player.role === PARASITE_ROLE &&
            !player.isAlive &&
            !player.parasiteBodyTaken &&
            !player.parasitePending &&
            !player.parasiteBodyId
        ).forEach(player => {
            player.parasitePending = true;
            player.parasiteNightsRemaining = 3;
        });
    }

    if (phase === 'DAY' || phase === 'VOTE') prepareCarrierTransformation(room);

    if (phase === 'DAY') {
        room.dayStartAliveCount = room.players.filter(player => player.isAlive).length;
        room.players.forEach(player => {
            if (player.role === 'Suikastçi') player.hasAssassinated = false;
        });
        updateHainKoyluCountdown(roomCode);
        if (room.hunterStand) {
            room.hunterStand.expiresAt = Date.now() + 20000;
            io.to(roomCode).emit('systemAnnounce', '[SİSTEM] 🎯 Avcı Köylü 20 saniyelik son direnişine başladı!');
        }
    }

    sendGameState(roomCode);

    room.timer = setInterval(() => {
        room.timeLeft--;
        io.to(roomCode).emit('timerUpdate', room.timeLeft);

        if (room.timeLeft <= 0) {
            clearInterval(room.timer);
            nextPhase(roomCode);
        } else if (room.phase === 'DAY' && room.hunterStand && Date.now() >= room.hunterStand.expiresAt) {
            const hunter = room.players.find(player => player.id === room.hunterStand.playerId);
            if (hunter) hunter.hunterStand = false;
            room.hunterStand = null;
            io.to(roomCode).emit('systemAnnounce', '[SİSTEM] Avcı Köylünün 20 saniyelik ateş hakkı sona erdi.');
            sendGameState(roomCode);
            checkWinCondition(roomCode);
        }
    }, 1000);
}

function isOnlyHainKoylu(room) {
    const alivePlayers = room.players.filter(player => player.isAlive);
    const aliveHainTeam = alivePlayers.filter(isCountedHain);
    const aliveHainKoylu = alivePlayers.filter(isHainKoyluPlayer);
    return aliveHainKoylu.length === 1 && aliveHainTeam.length === 1;
}

function updateHainKoyluCountdown(roomCode) {
    const room = rooms[roomCode];
    if (!room || room.phase !== 'DAY' || !isOnlyHainKoylu(room)) return;

    if (room.hainKoyluCountdown == null && room.hainKoyluCountdownPending) {
        room.hainKoyluCountdown = 3;
        room.hainKoyluCountdownPending = false;
        io.to(roomCode).emit('systemAnnounce', '[SİSTEM] ⚠️ 3 gün içinde hain köylüyü bulun!');
    } else if (room.hainKoyluCountdown > 1) {
        room.hainKoyluCountdown--;
        io.to(roomCode).emit('systemAnnounce', `[SİSTEM] ⚠️ Hain köylüyü bulun! Kalan gün: ${room.hainKoyluCountdown}`);
    }
}

function endHainKoyluGame(roomCode) {
    const room = rooms[roomCode];
    const winner = room && room.players.find(player => player.isAlive && isHainKoyluPlayer(player));
    if (!room || !winner || hasAzizVictoryBlock(room)) return false;

    clearInterval(room.timer);
    sendGameState(roomCode);
    emitGameOver(roomCode, { winner: 'HAİN KÖYLÜ', msg: `🎉 ${winner.username} hain köylü olarak üç günlük sayacı tamamladı ve kazandı!` });
    return true;
}

function checkHainKoyluBeforeNight(roomCode) {
    const room = rooms[roomCode];
    if (!room || room.hainKoyluCountdown !== 1 || !isOnlyHainKoylu(room)) return false;
    return endHainKoyluGame(roomCode);
}

function nextPhase(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;

    if (room.dayNumber === 1 && room.phase === 'DAY') {
        goToNight(roomCode);
        return;
    }

    if (room.phase === 'DAY') {
        room.trialCount = 0;
        startVotePhase(roomCode);

    } else if (room.phase === 'VOTE') {
        evaluateVoteResult(roomCode);

    } else if (room.phase === 'DEFENSE') {
        room.judgmentVotes = {};
        io.to(roomCode).emit('systemAnnounce', '[SİSTEM] ⚖️ Savunma süresi doldu! Karar vakti: Suçlu mu, Suçsuz mu?');
        startPhase(roomCode, 'JUDGMENT', room.settings.judgmentTime);

    } else if (room.phase === 'JUDGMENT') {
        evaluateJudgmentResult(roomCode);

    } else if (room.phase === 'NIGHT') {
        calculateNightResult(roomCode);
        room.players.filter(player => player.role === PARASITE_ROLE && player.parasitePending).forEach(parasite => {
            const target = advanceParasitePossession(parasite, room.players);
            if (target) {
                checkGunPass(room, target);
                propagateLoverDeaths(room);
                io.to(parasite.id).emit('systemAnnounce', `[SİSTEM] 🕯️ ${target.username} adlı kişinin bedenine girdin.`);
            }
        });
        updateNoDeathStreak(room);
        if (getRitualistWinner(room.players)) {
            checkWinCondition(roomCode);
            return;
        }
        if (room.noDeathDays >= 4) {
            clearInterval(room.timer);
            sendGameState(roomCode);
            emitGameOver(roomCode, { winner: 'BERABERE', msg: '🤝 Dört gün boyunca kimse ölmediği için oyun berabere sonuçlandı.' });
            return;
        }
        if (!room.hunterStand && checkWinCondition(roomCode)) return;

        room.dayNumber++;
        room.players.forEach(player => {
            player.spyListenTonight = false;
        });
        room.defendantId = null;
        io.to(roomCode).emit('phaseChangeClearTarget');
        io.to(roomCode).emit('systemAnnounce', `[SİSTEM] ☀️ Gün ${room.dayNumber} başladı! Kasaba uyandı.`);
        startPhase(roomCode, 'DAY', room.settings.dayTime);
    }
}

function addBotNightActions(room) {
    const alivePlayers = room.players.filter(player => player.isAlive);
    const chooseTarget = bot => {
        const targets = alivePlayers.filter(player => player.id !== bot.id);
        return targets.length > 0 ? targets[Math.floor(Math.random() * targets.length)] : null;
    };

    room.players.filter(player => player.isBot && player.isAlive).forEach(bot => {
        let target = null;
        let actionType;

        if (bot.role === 'Büyücü Hain' && !bot.hasGun) {
            const controlled = alivePlayers.find(player =>
                player.id !== bot.id && !isHainPlayer(player) && player.role !== 'Kundakçı'
            );
            target = chooseTarget(bot);
            if (controlled && target && target.id !== controlled.id) {
                room.nightActions[bot.id] = {
                    role: bot.role,
                    actionType: 'WIZARD',
                    targetId: target.id,
                    controlledId: controlled.id,
                    controlledRole: controlled.role
                };
                return;
            }
        } else if (bot.role === 'Jester') {
            target = bot;
            actionType = 'JESTER_SHIELD';
            bot.jesterShield = 0;
        } else if (bot.role === 'Kayıp Hain') {
            target = chooseTarget(bot);
        } else if (bot.role === 'Kundakçı') {
            const doused = alivePlayers.find(player => player.isDoused && player.id !== bot.id);
            target = doused ? { id: 'IGNITE' } : chooseTarget(bot);
        } else if (bot.role === 'Ninja Hain' && !bot.ninjaUsed) {
            target = chooseTarget(bot);
            actionType = 'NINJA';
            bot.ninjaUsed = true;
        } else if (bot.role === RITUALIST_ROLE && !bot.hasCultGun &&
            bot.ritualistLastGuessNight !== room.dayNumber) {
            const targets = alivePlayers.filter(player =>
                player.id !== bot.id && !(bot.ritualistGuessedPlayerIds || []).includes(player.id)
            );
            target = targets.length > 0 ? targets[Math.floor(Math.random() * targets.length)] : null;
            if (target) {
                const guessedRole = CONFIGURABLE_ROLE_NAMES[Math.floor(Math.random() * CONFIGURABLE_ROLE_NAMES.length)];
                bot.ritualistLastGuessNight = room.dayNumber;
                room.nightActions[bot.id] = {
                    role: RITUALIST_ROLE,
                    actionType: 'RITUALIST_GUESS',
                    targetId: target.id,
                    guessedRole
                };
                return;
            }
        } else if (bot.role === 'Doktor' || bot.role === 'Uyutucu' || bot.role === 'Tuzakçı Köylü' ||
            bot.role === 'Gözcü' || bot.role === 'Ayakçı' || bot.role === 'Kahin Köylü' ||
            bot.role === 'Gölge Ajanı' || bot.role === 'Düzenbaz Köylü') {
            target = chooseTarget(bot);
        } else if (bot.role === 'Müttefik') {
            target = bot.allyTargetId
                ? alivePlayers.find(player => player.id === bot.allyTargetId && player.isAlive)
                : chooseTarget(bot);
        } else if (bot.role === 'Vigilante' && bot.ammo > 0) {
            target = chooseTarget(bot);
        } else if (bot.role === TRIGGER_HAIN_ROLE && !bot.hasGun) {
            target = chooseTarget(bot);
            actionType = 'TRIGGER_HAIN';
        } else if (bot.role === 'Seri Katil' ||
            (bot.hasGun && ALL_HAIN_ROLES.includes(bot.role))) {
            target = chooseTarget(bot);
        } else if (bot.role === 'Susturucu' || bot.role === 'Jester') {
            target = chooseTarget(bot);
        }

        if (!target) return;
        if (bot.role === 'Kundakçı' && target.id === 'IGNITE') {
            room.nightActions[bot.id] = { role: bot.role, targetId: 'IGNITE' };
        } else {
            room.nightActions[bot.id] = { role: bot.role, targetId: target.id, actionType };
        }
        if (bot.role === 'Vigilante') bot.ammo--;
    });
}

function startVotePhase(roomCode) {
    const room = rooms[roomCode];
    room.votes = {};
    room.defendantId = null;
    io.to(roomCode).emit('phaseChangeClearTarget');
    io.to(roomCode).emit('systemAnnounce', `[SİSTEM] 🗳️ Oylama başladı (${room.settings.voteTime}s).`);
    startPhase(roomCode, 'VOTE', room.settings.voteTime);
}

function evaluateVoteResult(roomCode) {
    const room = rooms[roomCode];
    const voteCounts = getVoteCounts(room.votes, room.players, room.dayNumber);

    let maxVotes = 0;
    let selectedTarget = null;
    let tie = false;

    Object.entries(voteCounts).forEach(([targetId, count]) => {
        if (count > maxVotes) {
            maxVotes = count;
            selectedTarget = targetId;
            tie = false;
        } else if (count === maxVotes) {
            tie = true;
        }
    });

    if (selectedTarget && selectedTarget !== 'PAS' && !tie) {
        const defendant = room.players.find(p => p.id === selectedTarget);
        if (defendant) {
            io.to(roomCode).emit('systemAnnounce', `[SİSTEM] 🗳️ ${defendant.username} ${maxVotes} oy ile kürsüye alındı.`);
        }
    } else if (selectedTarget === 'PAS' && !tie) {
        io.to(roomCode).emit('systemAnnounce', `[SİSTEM] 🗳️ ${voteCounts.PAS || 0} oy ile pas geçildi.`);
    } else if (tie) {
        const tiedTargets = Object.entries(voteCounts)
            .filter(([, count]) => count === maxVotes)
            .map(([targetId]) => targetId === 'PAS' ? 'PAS' : room.players.find(p => p.id === targetId)?.username || 'Bilinmeyen');
        io.to(roomCode).emit('systemAnnounce', `[SİSTEM] 🗳️ Oylama berabere kaldı (${tiedTargets.join(', ')}: ${maxVotes} oy). Pas geçildi.`);
    } else {
        io.to(roomCode).emit('systemAnnounce', '[SİSTEM] 🗳️ 0 oy ile pas geçildi.');
    }

    if (!selectedTarget || selectedTarget === 'PAS' || tie || maxVotes === 0) {
        if (checkHainKoyluBeforeNight(roomCode)) return;
        io.to(roomCode).emit('systemAnnounce', '[SİSTEM] Yeterli çoğunluk sağlanamadı / Geçildi. Geceye geçiliyor.');
        goToNight(roomCode);
    } else {
        const defendant = room.players.find(p => p.id === selectedTarget);
        if (defendant && defendant.isAlive) {
            room.defendantId = defendant.id;
            io.to(roomCode).emit('systemAnnounce', `[SİSTEM] ${defendant.username} sanık kürsüsünde. Oylayınız.`);
            startPhase(roomCode, 'DEFENSE', room.settings.defenseTime);
        } else {
            if (checkHainKoyluBeforeNight(roomCode)) return;
            goToNight(roomCode);
        }
    }
}

function evaluateJudgmentResult(roomCode) {
    const room = rooms[roomCode];
    const guiltyList = [];
    const innocentList = [];
    const abstainList = [];
    let guiltyVotes = 0;
    let innocentVotes = 0;
    let abstainVotes = 0;
    const defendant = room.players.find(p => p.id === room.defendantId);

    const eligibleVoters = room.players.filter(p => p.isAlive && !p.isBot && p.id !== room.defendantId);

    eligibleVoters.forEach(voter => {
        const verdict = room.judgmentVotes[voter.id];
        const weight = getVoteWeight(voter, room.dayNumber);
        if (verdict === 'GUILTY') {
            guiltyList.push(voter.username);
            guiltyVotes += weight;
        } else if (verdict === 'INNOCENT') {
            innocentList.push(voter.username);
            innocentVotes += weight;
        } else if (verdict === 'ABSTAIN') {
            abstainList.push(voter.username);
            abstainVotes += weight;
        }
    });

    const azizGuiltyBonus = getAzizGuiltyBonus(defendant, room.dayNumber);
    if (azizGuiltyBonus > 0) {
        guiltyList.push('Aziz Köylü gücü');
        guiltyVotes += azizGuiltyBonus;
    }

    const formatVoterList = voters => voters.length > 0
        ? voters.map(voter => voter === 'Aziz Köylü gücü' ? voter : `${voter} kişisi`).join(', ')
        : 'Kimse';
    io.to(roomCode).emit('systemAnnounce', `[${guiltyVotes}] Suçlu: ${formatVoterList(guiltyList)}`);
    io.to(roomCode).emit('systemAnnounce', `[${innocentVotes}] Suçsuz: ${formatVoterList(innocentList)}`);
    io.to(roomCode).emit('systemAnnounce', `[${abstainVotes}] Pas: ${formatVoterList(abstainList)}`);

    if (guiltyVotes > innocentVotes) {
        if (defendant) {
            defendant.isAlive = false;
            defendant.roleHidden = Boolean(defendant.isCleaned);
            const roleLabel = defendant.roleHidden ? 'GİZLİ' : getDeadRoleLabel(defendant);
            io.to(roomCode).emit('systemAnnounce', `[SİSTEM] ⚖️ Duruşma Sonucu: ${guiltyVotes} Suçlu / ${innocentVotes} Suçsuz. ${defendant.username} İDAM EDİLDİ! Rolü: ${roleLabel}`);
            
            checkGunPass(room, defendant);
            propagateLoverDeaths(room);

            const executionerWinner = getExecutionerWinner(room.players, defendant.id);
            if (executionerWinner) {
                clearInterval(room.timer);
                sendGameState(roomCode);
                const wonByTargetExecution = executionerWinner.isAlive;
                emitGameOver(roomCode, {
                    winner: 'CELLAT',
                    msg: wonByTargetExecution
                        ? `⚖️ ${executionerWinner.username} hedefini astırdı ve Cellat olarak kazandı!`
                        : `⚖️ Hedefi öldükten sonra kendini astıran ${executionerWinner.username}, Cellat olarak kazandı!`
                });
                return;
            }

            if (defendant.role === 'Jester') {
                clearInterval(room.timer);
                sendGameState(roomCode);
                emitGameOver(roomCode, { winner: 'JESTER', msg: `🎉 ${defendant.username} kendini astırmayı başardı ve Jester olarak kazandı!` });
                return;
            }
        }
        if (checkWinCondition(roomCode)) return;
        if (checkHainKoyluBeforeNight(roomCode)) return;
        goToNight(roomCode);
    } else {
        io.to(roomCode).emit('systemAnnounce', `[SİSTEM] ⚖️ Duruşma Sonucu: ${guiltyVotes} Suçlu / ${innocentVotes} Suçsuz. ${defendant ? defendant.username : 'Sanık'} serbest kaldı.`);
        
        room.defendantId = null; 
        room.trialCount++;

        if (room.trialCount < 3) {
            startVotePhase(roomCode);
        } else {
            io.to(roomCode).emit('systemAnnounce', '[SİSTEM] Bugünkü oylama hakkı bitti. Geceye geçiliyor.');
            if (checkHainKoyluBeforeNight(roomCode)) return;
            goToNight(roomCode);
        }
    }
}

function goToNight(roomCode) {
    const room = rooms[roomCode];
    room.nightActions = {};
    room.nightActionPasses = {};
    addBotNightActions(room);
    room.defendantId = null;
    io.to(roomCode).emit('phaseChangeClearTarget');
    io.to(roomCode).emit('systemAnnounce', '[SİSTEM] 🌙 Gece çöktü...');
    const activeSpy = room.players.some(player =>
        player.isAlive && player.role === 'Casus' && player.spyListenTonight
    );
    if (activeSpy) {
        getNightChatNoticeRecipients(room.players).forEach(playerId => {
            io.to(playerId).emit('chatMessage', {
                sender: '[SİSTEM]',
                text: 'Dinleniyorsun: Casus bu gece sohbetinizi dinliyor.',
                type: 'spy'
            });
        });
    }
    startPhase(roomCode, 'NIGHT', room.settings.nightTime);
}

function calculateNightResult(roomCode) {
    const room = rooms[roomCode];
    if (!room) return;

    const actions = room.nightActions || {};
    room.mutedPlayerId = null;
    const getActionRole = (actorId, act) => act && (act.controlledRole || (room.players.find(player => player.id === actorId) || {}).role);

    Object.entries(actions).forEach(([actorId, act]) => {
        const actor = room.players.find(p => p.id === actorId);
        const effectiveRole = act.controlledBy ? act.role : actor && actor.role;
        if (!actor || !actor.isAlive || effectiveRole !== 'Uyutucu') return;

        const target = room.players.find(p => p.id === act.targetId);
        if (!target) return;

        if (!canBePutToSleep(target, actions[target.id])) {
            io.to(actor.id).emit('chatMessage', { sender: '[UYUTUCU]', text: '💤 Eylemin işlemedi.', type: 'green' });
            return;
        }

        if (target.role === 'Seri Katil' || target.role === LOST_HAIN_ROLE || hasAutomaticShield(target)) {
            io.to(actor.id).emit('chatMessage', { sender: '[UYUTUCU]', text: '💤 Eylemin işlemedi.', type: 'green' });
            return;
        }

        io.to(target.id).emit('systemAnnounce', '[SİSTEM] 💤 Bu gece uyutuldun!');

        if (!actions[target.id] || !actions[target.id].targetId) {
            io.to(actor.id).emit('chatMessage', { sender: '[UYUTUCU]', text: '💤 Eylemin işlemedi.', type: 'green' });
        } else if (target.role === 'Kundakçı' && actions[target.id].targetId === 'IGNITE') {
            io.to(actor.id).emit('chatMessage', { sender: '[UYUTUCU]', text: '🔥 Kundakçının yakma eylemi durdurulamaz.', type: 'green' });
        } else {
            delete actions[target.id];
            io.to(actor.id).emit('chatMessage', { sender: '[UYUTUCU]', text: '💤 Eylemin işledi.', type: 'green' });
        }
    });

    // İlk gece seçim yapılmazsa Müttefik için yaşayan rastgele bir hedef belirle.
    if (room.dayNumber === 1) {
        room.players.filter(player => player.isAlive && player.role === 'Müttefik').forEach(ally => {
            if (!actions[ally.id]) {
                const targets = room.players.filter(player => player.isAlive);
                const target = targets[Math.floor(Math.random() * targets.length)];
                if (target) actions[ally.id] = { role: ally.role, targetId: target.id };
            }
        });
    }

    Object.entries(actions).forEach(([actorId, act]) => {
        if (act.actionType !== 'WIZARD') return;
        const controlled = room.players.find(p => p.id === act.controlledId);
        if (!controlled || !controlled.isAlive) return;
        const wizard = room.players.find(p => p.id === actorId);
        const controlledAction = actions[controlled.id];
        if (hasAutomaticShield(controlled)) {
            io.to(controlled.id).emit('systemAnnounce', '[SİSTEM] 🪄 Bu gece gücün ele geçirildi. Kontrol edildin ama kalkanın sayesinde etkilenmedin.');
            return;
        }
        if (NON_VISITING_ROLES.includes(controlled.role) || !controlledAction || controlledAction.actionType === 'WIZARD') {
            if (wizard) io.to(wizard.id).emit('chatMessage', { sender: '[BÜYÜCÜ HAIN]', text: `🪄 ${controlled.role} gücünü ${controlled.username} kişisine karşı kullandın; bu rol bu gece evinden çıkamadığı için etkisi olmadı.`, type: 'green' });
            delete actions[controlled.id];
            actions[controlled.id] = { role: controlled.role, targetId: null, controlledBy: actorId, noVisit: true };
            return;
        }
        io.to(controlled.id).emit('chatMessage', { sender: '[SİSTEM]', text: '🪄 Bu gece gücün ele geçirildi. Kontrol edildin ve eylemini yapamadın.', type: 'green' });
        delete actions[controlled.id];
        actions[controlled.id] = {
            role: act.controlledRole,
            targetId: act.targetId,
            controlledBy: actorId
        };
    });

    let docTarget = null, docActor = null;
    let allyProtectTarget = null;
    let loverProtectTarget = null;
    let skTarget = null, skActor = null;
    let eziciTarget = null, eziciActor = null, eziciStage = 1;
    let hainTarget = null, hainActor = null;
    let triggerHainTarget = null, triggerHainActor = null, triggerHainIsGuess = false;
    let lostHainTarget = null, lostHainActor = null;
    let vigTarget = null, vigActor = null;
    let silencerTarget = null, silencerActor = null;
    let gozcuTarget = null, gozcuActor = null;
    let ayakciTarget = null, ayakciActor = null;
    let arsoIgnite = false, arsoDouseTarget = null, arsoActor = null;
    let shadowTarget = null, shadowActor = null;
    let kahinTarget = null, kahinActor = null;
    const detectiveQueries = [];
    const ritualistGuesses = [];
    let cultTarget = null, cultActor = null, cultActionType = null;
    let ninjaTarget = null, ninjaActor = null;
    const trapTargets = new Set();
    const trapActors = new Map();
    let tricksterTarget = null, tricksterActor = null;
    // Tracks which actorIds performed a genuine Kill/Attack action this night
    // (armed Hain, Tetikçi Hain, Vigilante, Seri Katil, or Ninja Hain). Only these matter for
    // deciding whether a reflected Deceiver (Düzenbaz Köylü) redirect is lethal.
    const killPerformerIds = new Set();

    Object.entries(actions).forEach(([actorId, act]) => {
        const actor = room.players.find(p => p.id === actorId);
        const effectiveRole = act.controlledBy ? act.role : actor && actor.role;
        if (actor && actor.isAlive && effectiveRole === 'Tuzakçı Köylü' && act.targetId) {
            trapTargets.add(act.targetId);
            trapActors.set(act.targetId, actor);
        }
    });

    Object.entries(actions).forEach(([actorId, act]) => {
        const actor = room.players.find(p => p.id === actorId);
        const effectiveRole = act.controlledBy ? act.role : actor && actor.role;
        if (actor && actor.isAlive && effectiveRole === 'Düzenbaz Köylü' && act.targetId) {
            tricksterTarget = act.targetId;
            tricksterActor = actor;
        }
    });

    Object.entries(actions).forEach(([actorId, act]) => {
        const actor = room.players.find(p => p.id === actorId);
        const effectiveRole = act.controlledBy ? act.role : actor && actor.role;
        if (!actor || !actor.isAlive || !act.targetId || !trapTargets.has(act.targetId)) return;
        const effectiveEziciStage = effectiveRole === EZICI_PATRON_ROLE ? getEziciPatronStage(actor) : 1;
        if (!['Seri Katil', 'Kundakçı', LOST_HAIN_ROLE].includes(effectiveRole) &&
            !(effectiveRole === EZICI_PATRON_ROLE && effectiveEziciStage >= 3) &&
            !roleHasAutomaticShield(effectiveRole) && !hasAutomaticShield(actor) &&
            effectiveRole !== 'Tuzakçı Köylü' && !(effectiveRole === 'Ninja Hain' && act.actionType === 'NINJA')) {
            act.blockedByTrap = true;
            const trapper = trapActors.get(act.targetId);
            if (trapper) {
                io.to(trapper.id).emit('systemAnnounce', '[SİSTEM] 🪤 Tuzağın tetiklendi!');
            }
            io.to(actor.id).emit('systemAnnounce', '[SİSTEM] 🪤 Bir tuzağa bastın!');
        }
    });

    // --- DÜZENBAZ KÖYLÜ (DECEIVER) — GENERAL REFLECTION LOGIC ---
    // Every action aimed at the Deceiver's visited target this night is redirected back
    // onto its own performer, so it ends up affecting the performer instead of the
    // original target. The sole exception is the Arsonist (Kundakçı): his dousing/ignite
    // action is never reflected, so if he ends up burning the visited house, anyone still
    // "present" there that night (including the Deceiver himself, whose own action target
    // is never redirected away) burns along with it.
    if (tricksterActor) {
        const tricksterOwnAction = actions[tricksterActor.id];
        if (tricksterOwnAction && tricksterOwnAction.blockedByTrap) {
            // Deceiver himself stepped on a trap - his visit never happened, no reflection.
            tricksterActor = null;
        } else {
            Object.entries(actions).forEach(([actorId, act]) => {
                const visitor = room.players.find(p => p.id === actorId);
                if (!visitor || visitor.id === tricksterActor.id || !visitor.isAlive) return;
                if (act.targetId !== tricksterTarget || act.noVisit || act.blockedByTrap) return;
                if (hasAutomaticShield(visitor)) return;

                act.reflectedTargetId = visitor.id;
                act.originalTargetId = act.targetId;
                act.targetId = visitor.id;
                act.reflectedByTrickster = true;
                io.to(visitor.id).emit('chatMessage', { sender: '[DÜZENBAZ KÖYLÜ]', text: '🪞 Düzenbaz Köylü eylemini sana yansıttı; eylemin kendi üzerinde gerçekleşti.', type: 'green' });
            });
        }
    }

    const cleanedTargetIds = getCleanedTargetIds(room.players, actions);
    cleanedTargetIds.forEach(targetId => {
        const target = room.players.find(player => player.id === targetId);
        if (target) target.isCleaned = true;
    });

    Object.entries(actions).forEach(([actorId, act]) => {
        const actor = room.players.find(p => p.id === actorId);
        if (!actor || (!actor.isAlive && actor.role !== 'Melek' && actor.role !== 'Müttefik') || act.blockedByTrap) return;

        if (act.actionType === 'CULT_ATTACK' || act.actionType === 'CULT_CONVERT') {
            cultTarget = act.targetId;
            cultActor = actor;
            cultActionType = act.actionType;
            if (act.actionType === 'CULT_ATTACK') killPerformerIds.add(actorId);
            return;
        }

        if (actor.isLover && act.actionType === 'LOVER_PROTECT') {
            if (room.loverShieldUsed) return;
            loverProtectTarget = act.targetId;
            room.loverShieldUsed = true;
            actor.loverProtectUsed = true;
            const loverPartner = room.players.find(player => player.id === actor.loverPartnerId);
            if (loverPartner) loverPartner.loverProtectUsed = true;
            return;
        }

        if (actor.role === RITUALIST_ROLE && act.actionType === 'RITUALIST_GUESS') {
            ritualistGuesses.push({ actor, targetId: act.targetId, guessedRole: act.guessedRole });
            return;
        }

        if (act.actionType === 'NECROMANCER' || act.actionType === 'ASTRAL') {
            if (act.role === AZIZ_ROLE) {
                registerAzizNightBonus(room, act.targetId);
            } else if (act.role === 'Düzenbaz Köylü') {
                tricksterTarget = act.targetId;
                tricksterActor = actor;
            } else if (act.role === 'Seri Katil') {
                skTarget = act.targetId;
                skActor = actor;
                killPerformerIds.add(actorId);
            } else if (act.role === 'Kayıp Hain') {
                lostHainTarget = act.targetId;
                lostHainActor = actor;
                killPerformerIds.add(actorId);
            } else if (act.role === 'Vigilante') {
                vigTarget = act.targetId;
                vigActor = actor;
                killPerformerIds.add(actorId);
            } else if (act.role === 'Ninja Hain') {
                ninjaTarget = act.targetId;
                ninjaActor = actor;
                killPerformerIds.add(actorId);
            } else if (act.role === 'Doktor') {
                const target = room.players.find(player => player.id === act.targetId && player.isAlive);
                if (target) {
                    docTarget = target.id;
                    docActor = actor;
                }
            } else if (act.role === 'Gölge Ajanı') {
                shadowTarget = act.targetId;
                shadowActor = actor;
            } else if (act.role === 'Kahin Köylü') {
                kahinTarget = act.targetId;
                kahinActor = actor;
            } else if (act.role === 'Gözcü') {
                gozcuTarget = act.targetId;
                gozcuActor = actor;
            } else if (act.role === 'Ayakçı') {
                ayakciTarget = act.targetId;
                ayakciActor = actor;
            } else if (act.role === 'Susturucu') {
                silencerTarget = act.targetId;
                silencerActor = actor;
            } else if (act.role === 'Dedektif') {
                detectiveQueries.push({
                    targetId: act.targetId,
                    actor,
                    category: act.detectiveCategory
                });
            }
            return;
        }

        if (act.controlledBy && act.role === 'Düzenbaz Köylü') {
            tricksterTarget = act.targetId;
            tricksterActor = actor;
        }
        else if (act.controlledBy && act.role === 'Seri Katil') { skTarget = act.targetId; skActor = actor; killPerformerIds.add(actorId); }
        else if (act.controlledBy && act.role === EZICI_PATRON_ROLE && getEziciPatronStage(actor) >= 2) {
            eziciTarget = act.targetId;
            eziciActor = actor;
            eziciStage = getEziciPatronStage(actor);
            killPerformerIds.add(actorId);
        }
        else if (act.controlledBy && (ALL_HAIN_ROLES.includes(act.role) || act.role === HAIN_KOYLU_ROLE)) {
            hainTarget = act.targetId;
            hainActor = actor;
            killPerformerIds.add(actorId);
        }
        else if (act.controlledBy && act.role === 'Vigilante') {
            vigTarget = act.targetId;
            vigActor = actor;
            killPerformerIds.add(actorId);
        }
        else if (actor.role === 'Doktor' || actor.role === 'Melek') {
            if (actor.role === 'Melek' && actor.isAlive) return;
            const target = room.players.find(player => player.id === act.targetId && player.isAlive);
            if (!target) return;
            docTarget = target.id;
            docActor = actor;
        }
        else if (actor.role === 'Müttefik') {
            const target = room.players.find(player => player.id === act.targetId && player.isAlive);
            if (act.actionType && act.actionType !== 'ALLY_PROTECT') return;
            const protectionLimit = getAllyProtectionLimit(room.startingPlayerCount || room.players.length);
            if (!target || actor.allyProtectDisabled || actor.allyProtectUses >= protectionLimit) return;
            if (!actor.isAlive && target.id === actor.id) return;
            if (room.dayNumber > 1 && actor.allyTargetId !== target.id) return;
            actor.allyTargetId = target.id;
            actor.allyProtectUses++;
            allyProtectTarget = target.id;
            io.to(actor.id).emit('chatMessage', { sender: '[MÜTTEFİK]', text: `${target.username} adlı kişiyi korudun. Koruma hakkın: ${protectionLimit - actor.allyProtectUses}`, type: 'green' });
        }
        else if (actor.role === 'Gölge Ajanı' && !actor.hasGun) { shadowTarget = act.targetId; shadowActor = actor; }
        else if (actor.role === 'Dedektif' && act.actionType === 'DETECTIVE') {
            detectiveQueries.push({
                targetId: act.targetId,
                actor,
                category: act.category
            });
        }
        else if (actor.role === 'Kahin Köylü') { kahinTarget = act.targetId; kahinActor = actor; }
        else if (actor.role === 'Seri Katil') { skTarget = act.targetId; skActor = actor; killPerformerIds.add(actorId); }
        else if (actor.role === EZICI_PATRON_ROLE && getEziciPatronStage(actor) >= 2) {
            eziciTarget = act.targetId;
            eziciActor = actor;
            eziciStage = getEziciPatronStage(actor);
            killPerformerIds.add(actorId);
        }
        else if (actor.role === LOST_HAIN_ROLE) {
            lostHainTarget = act.targetId;
            lostHainActor = actor;
            killPerformerIds.add(actorId);
        }
        else if (actor.role === TRIGGER_HAIN_ROLE && !actor.hasGun) {
            triggerHainTarget = act.targetId;
            triggerHainActor = actor;
            triggerHainIsGuess = act.actionType === 'TRIGGER_HAIN';
            const target = room.players.find(player => player.id === act.targetId);
            if (!triggerHainIsGuess || isTriggerHainGuessCorrect(target, actor.triggerHainTargetRole)) {
                killPerformerIds.add(actorId);
            }
        }
        else if (actor.hasGun && ALL_HAIN_ROLES.includes(actor.role) && act.actionType !== 'NINJA') {
            hainTarget = act.targetId;
            hainActor = actor;
            killPerformerIds.add(actorId);
        }
        else if (actor.role === 'Susturucu' && !actor.hasGun) {
            silencerActor = actor;
            silencerTarget = act.targetId;
        }
        else if (actor.role === 'Vigilante' && actor.ammo > 0) {
            vigTarget = act.targetId;
            vigActor = actor;
            actor.ammo--;
            killPerformerIds.add(actorId);
        }
        else if (actor.role === 'Gözcü') { gozcuTarget = act.targetId; gozcuActor = actor; }
        else if (actor.role === 'Ayakçı') { ayakciTarget = act.targetId; ayakciActor = actor; }
        else if (actor.role === 'Kundakçı') {
            if (act.targetId === 'IGNITE') arsoIgnite = true;
            else arsoDouseTarget = act.targetId;
            arsoActor = actor;
        }
        else if (actor.role === 'Ninja Hain' && act.actionType === 'NINJA') {
            ninjaTarget = act.targetId;
            ninjaActor = actor;
            killPerformerIds.add(actorId);
        }
        else if (actor.role === 'Jester' && act.actionType === 'JESTER_SHIELD' && act.targetId === actor.id) {
            actor.jesterShieldProtected = true;
        }
        else if (actor.role === AZIZ_ROLE) {
            registerAzizNightBonus(room, act.targetId);
        }
    });

    if (docActor && docTarget) {
        const healedPlayer = room.players.find(p => p.id === docTarget);
        if (healedPlayer) {
            const roleLabel = docActor.role === 'Melek' ? 'MELEK' : 'DOKTOR';
            const actionText = docActor.role === 'Melek' ? 'korudun' : 'iyileştirdin';
            io.to(docActor.id).emit('chatMessage', { sender: `[${roleLabel}]`, text: `${healedPlayer.username} adlı kişiyi ${actionText}.`, type: 'green' });
        }
    }

    if (silencerTarget && silencerActor) {
        const silencedPlayer = room.players.find(p => p.id === silencerTarget);
        room.mutedPlayerId = silencerTarget;
        emitRoleActionMessage(silencerActor, silencedPlayer ? `${silencedPlayer.username} kişisini susturdun.` : 'Birini susturdun.');
        io.to(silencerTarget).emit('chatMessage', { sender: '[SUSTURUCU]', text: '🤐 Gece bir Susturucu tarafından hedef alındınız! Yarın konuşamayacaksınız.', type: 'green' });
    }

    let killedList = [];

    const serialKiller = room.players.find(p => p.role === 'Seri Katil');
    const isArmedHain = player => Boolean(player && player.hasGun && ALL_HAIN_ROLES.includes(player.role));
    const isMutualSerialKillerHainAttack = Boolean(
        serialKiller &&
        hainActor &&
        isArmedHain(hainActor) &&
        skTarget === hainActor.id &&
        hainTarget === serialKiller.id
    );
    const isMutualIgniteAttackOnArsonist = Boolean(
        arsoIgnite &&
        arsoActor &&
        ((serialKiller && skTarget === arsoActor.id) ||
            (hainActor && isArmedHain(hainActor) && hainTarget === arsoActor.id) ||
            (vigActor && vigTarget === arsoActor.id))
    );
    let eziciKillsThisNight = 0;

    function processAttack(attacker, targetId, killerName, effectiveRole = attacker && attacker.role, ignoreProtections = false, bypassOtherProtections = false) {
        if (!attacker || !attacker.isAlive || !targetId) return;
        const victim = room.players.find(p => p.id === targetId);
        if (!victim || !victim.isAlive) return;

        const effectiveEziciStage = effectiveRole === EZICI_PATRON_ROLE ? getEziciPatronStage(attacker) : 1;
        const canKillShieldedRole = canRoleKillShieldedRole(effectiveRole, attacker.hasGun, effectiveEziciStage);
        const targetHasAutomaticShield = hasAutomaticShield(victim);
        if (targetHasAutomaticShield && !canKillShieldedRole) {
            io.to(victim.id).emit('systemAnnounce', '[SİSTEM] 🛡️ Sana saldırdılar ama korundun!');
            io.to(attacker.id).emit('chatMessage', { sender: '[SİSTEM]', text: 'Hedefinizi öldüremediniz.', type: 'green' });
            return;
        }

        if (isMutualIgniteAttackOnArsonist &&
            attacker.id !== (triggerHainActor && triggerHainActor.id) &&
            victim.id === arsoActor.id) {
            io.to(victim.id).emit('systemAnnounce', '[SİSTEM] 🛡️ Sana saldırdılar ama korundun!');
            io.to(attacker.id).emit('chatMessage', { sender: '[SİSTEM]', text: 'Hedefinizi öldüremediniz.', type: 'green' });
            if (attacker.role === 'Gizleyici' || attacker.role === 'Seri Katil') {
                attacker.isAlive = false;
                killedList.push({ player: attacker, killer: victim.role, hiddenRole: false });
                checkGunPass(room, attacker);
            }
            return;
        }

        if (isMutualSerialKillerHainAttack && attacker.id === hainActor.id && victim.id === serialKiller.id) {
            io.to(victim.id).emit('systemAnnounce', '[SİSTEM] 🛡️ Sana saldırdılar ama korundun!');
            io.to(attacker.id).emit('chatMessage', { sender: '[SİSTEM]', text: 'Hedefinizi öldüremediniz.', type: 'green' });
            attacker.isAlive = false;
            killedList.push({ player: attacker, killer: victim.role, hiddenRole: false });
            checkGunPass(room, attacker);
            return;
        }

        let protectedByDoc = !ignoreProtections && !bypassOtherProtections && (docTarget === targetId);
        let protectedByAlly = !ignoreProtections && !bypassOtherProtections && (allyProtectTarget === targetId);
        let protectedByLover = !ignoreProtections && !bypassOtherProtections && (loverProtectTarget === targetId);
        let protectedByJester = !ignoreProtections && !bypassOtherProtections && (victim.role === 'Jester' && victim.jesterShieldProtected);

        if (protectedByDoc || protectedByAlly || protectedByLover || protectedByJester) {
            io.to(victim.id).emit('systemAnnounce', '[SİSTEM] 🛡️ Sana saldırdılar ama korundun!');
            io.to(attacker.id).emit('chatMessage', { sender: '[SİSTEM]', text: 'Hedefinizi öldüremediniz.', type: 'green' });
            if (protectedByJester) {
                victim.jesterShieldProtected = false;
            }
        } else {
            victim.isAlive = false;
            if (victim.role === 'Avcı Köylü') {
                victim.hunterStand = true;
                victim.hunterStandUsed = false;
                room.hunterStand = { playerId: victim.id, expiresAt: 0 };
            }
            let hideRole = effectiveRole === 'Gizleyici';
            victim.roleHidden = hideRole;
            killedList.push({ player: victim, killer: killerName, hiddenRole: hideRole });
            checkGunPass(room, victim);
            if (effectiveRole === EZICI_PATRON_ROLE && attacker.role === EZICI_PATRON_ROLE) {
                eziciKillsThisNight++;
            }

            if (killerName === 'Vigilante' && shouldVigilanteDieAfterShot(attacker, victim)) {
                attacker.isAlive = false;
                killedList.push({ player: attacker, killer: 'Vicdan Azabı (İntihar)', hiddenRole: false });
                checkGunPass(room, attacker);
            }
        }
    }

    function processEziciPatronAttack() {
        if (!eziciActor || !eziciActor.isAlive || !eziciTarget) return;
        if (eziciStage < 5) {
            processAttack(
                eziciActor,
                eziciTarget,
                EZICI_PATRON_ROLE,
                EZICI_PATRON_ROLE,
                false,
                eziciStage >= 4
            );
            return;
        }

        const resident = room.players.find(player => player.id === eziciTarget && player.isAlive);
        const visitors = Object.entries(actions)
            .filter(([actorId, action]) =>
                actorId !== eziciActor.id && action.targetId === eziciTarget && !action.noVisit
            )
            .map(([actorId]) => room.players.find(player => player.id === actorId))
            .filter(player => player && player.isAlive);
        const victims = [...new Set([resident, ...visitors].filter(Boolean))];
        victims.forEach(victim => {
            if (!victim.isAlive) return;
            victim.isAlive = false;
            if (victim.role === 'Avcı Köylü') {
                victim.hunterStand = true;
                victim.hunterStandUsed = false;
                room.hunterStand = { playerId: victim.id, expiresAt: 0 };
            }
            killedList.push({ player: victim, killer: EZICI_PATRON_ROLE, hiddenRole: false });
            checkGunPass(room, victim);
            eziciKillsThisNight++;
        });
        const result = `🔥 ${victims.filter(victim => !victim.isAlive).length} kişi hedef evde ezildi.`;
        emitRoleActionMessage(eziciActor, result);
    }

    if (triggerHainActor && triggerHainTarget) {
        const target = room.players.find(player => player.id === triggerHainTarget);
        if (triggerHainIsGuess && !isTriggerHainGuessCorrect(target, triggerHainActor.triggerHainTargetRole)) {
            if (target && target.isAlive) {
                io.to(target.id).emit('chatMessage', {
                    sender: '[SİSTEM]',
                    text: `${triggerHainActor.username} kişisi seni yanlış tahmin etti.`,
                    type: 'green'
                });
            }
        } else {
            processAttack(triggerHainActor, triggerHainTarget, TRIGGER_HAIN_ROLE, TRIGGER_HAIN_ROLE, true);
        }
    }

    if (arsoActor && arsoDouseTarget && !arsoIgnite && arsoActor.isAlive) {
        const dTarget = room.players.find(p => p.id === arsoDouseTarget);
        if (dTarget && dTarget.isAlive) {
            dTarget.isDoused = true;
            emitRoleActionMessage(arsoActor, `🔥 ${dTarget.username} adlı kişinin evini yağladın.`);
            io.to(arsoActor.id).emit('chatMessage', { sender: '[KUNDAKÇI]', text: `🔥 ${dTarget.username} adlı kişinin evi yağlandı.`, type: 'green' });
        }
    }

    if (arsoIgnite && arsoActor && arsoActor.isAlive) {
        const dousedPlayers = room.players.filter(p => p.isAlive && p.isDoused && p.id !== arsoActor.id);
        const visitorsToDoused = Object.entries(actions)
            .filter(([actorId, act]) => act.targetId && !act.noVisit && dousedPlayers.some(target => target.id === act.targetId) && actorId !== arsoActor.id)
            .map(([actorId]) => room.players.find(p => p.id === actorId))
            .filter(p => p && p.isAlive && p.id !== arsoActor.id);
        const arsoVictims = [...new Set([...dousedPlayers, ...visitorsToDoused])];
        arsoVictims.forEach(v => {
            v.isAlive = false;
            if (v.role === 'Avcı Köylü') {
                v.hunterStand = true;
                v.hunterStandUsed = false;
                room.hunterStand = { playerId: v.id, expiresAt: 0 };
            }
            killedList.push({ player: v, killer: 'Kundakçı', hiddenRole: false });
            checkGunPass(room, v);
        });
    }

    if (eziciStage >= 4) processEziciPatronAttack();
    if (skTarget) processAttack(skActor, skTarget, 'Seri Katil', 'Seri Katil');
    if (eziciStage === 3) processEziciPatronAttack();
    if (ninjaActor && ninjaActor.isAlive && ninjaTarget) {
        const ninjaVictims = Object.entries(actions)
            .filter(([actorId, act]) => actorId !== ninjaActor.id && act.targetId === ninjaTarget && !act.noVisit)
            .map(([actorId]) => room.players.find(p => p.id === actorId))
            .filter(p => p && p.isAlive && !hasAutomaticShield(p));
        [...new Set(ninjaVictims)].forEach(victim => {
            victim.isAlive = false;
            const hiddenRole = false;
            victim.roleHidden = hiddenRole;
            killedList.push({ player: victim, killer: 'Ninja Hain', hiddenRole });
            checkGunPass(room, victim);
        });
        emitRoleActionMessage(ninjaActor, `🌑 Seçtiğin evde ${ninjaVictims.length} ziyaretçiyi öldürdün. Kalkanlı roller etkilenmedi.`);
        io.to(ninjaActor.id).emit('chatMessage', { sender: '[NINJA HAIN]', text: `🌑 Seçtiğin evde ${ninjaVictims.length} ziyaretçiyi öldürdün. Kalkanlı roller etkilenmedi.`, type: 'green' });
    }
    if (hainActor && hainTarget) processAttack(hainActor, hainTarget, actions[hainActor.id]?.role === 'Gizleyici' ? 'Gizleyici' : 'Hainler', actions[hainActor.id]?.role || hainActor.role);
    if (lostHainActor && lostHainTarget) processAttack(lostHainActor, lostHainTarget, LOST_HAIN_ROLE, LOST_HAIN_ROLE);
    if (eziciStage === 2) processEziciPatronAttack();
    if (cultActor && cultTarget && cultActionType === 'CULT_ATTACK') {
        processAttack(cultActor, cultTarget, 'Tarikat', 'Tarikat');
        io.to(cultActor.id).emit('chatMessage', {
            sender: '[TARİKAT]',
            text: `Hedefine saldırdın: ${room.players.find(player => player.id === cultTarget)?.username || 'hedef'}.`,
            type: 'cult'
        });
    }
    if (vigActor && vigTarget) processAttack(vigActor, vigTarget, 'Vigilante', 'Vigilante');

    if (cultActor && cultActionType === 'CULT_CONVERT') {
        const target = room.players.find(player => player.id === cultTarget && player.isAlive);
        if (cultActor.isAlive && target && isCultConversionTarget(target)) {
            target.isCult = true;
            target.isCultConverted = true;
            io.to(target.id).emit('chatMessage', {
                sender: '[TARİKAT]',
                text: 'Tarikata katıldın; tarikat sohbetine erişebilirsin.',
                type: 'cult'
            });
            io.to(cultActor.id).emit('chatMessage', {
                sender: '[TARİKAT LİDERİ]',
                text: `${target.username} tarikatına katıldı.`,
                type: 'cult'
            });
        } else {
            io.to(cultActor.id).emit('chatMessage', {
                sender: '[TARİKAT LİDERİ]',
                text: 'Bu gece hedefini tarikata dönüştüremedin.',
                type: 'cult'
            });
        }
    }

    // --- DÜZENBAZ KÖYLÜ (DECEIVER) — SURVIVAL OUTCOME ---
    // The Deceiver only pays with his life when the specific action that got reflected
    // back onto its performer was a genuine Kill/Attack (armed Hain, Tetikçi Hain,
    // Vigilante, Seri Katil, or Ninja Hain) - this is decided by killPerformerIds, populated purely from
    // action *type*, so it stays correct even if the self-inflicted attack was ultimately
    // survived thanks to Doctor/Lover/Jester protection. Any reflected non-killing action
    // (Susturma, Uyutma, Rol Öğrenme, Tuzak kurma, vb.) always leaves the Deceiver unharmed.
    if (tricksterActor && tricksterActor.isAlive) {
        const wasKillReflected = Object.keys(actions).some(actorId => {
            const act = actions[actorId];
            return act && act.reflectedByTrickster && killPerformerIds.has(actorId);
        });

        if (wasKillReflected) {
            tricksterActor.isAlive = false;
            killedList.push({ player: tricksterActor, killer: 'Düzenbaz Köylü yansıması', hiddenRole: false });
            checkGunPass(room, tricksterActor);
            io.to(tricksterActor.id).emit('chatMessage', { sender: '[DÜZENBAZ KÖYLÜ]', text: '🪞 Yansıttığın eylem ölümcül bir saldırıydı; bu yüzden sen de öldün!', type: 'green' });
        } else {
            io.to(tricksterActor.id).emit('chatMessage', { sender: '[DÜZENBAZ KÖYLÜ]', text: '🪞 Yansıttığın eylem öldürücü değildi; sapasağlam hayattasın.', type: 'green' });
        }

        const reflectedTarget = room.players.find(p => p.id === tricksterTarget);
        if (reflectedTarget) emitRoleActionMessage(tricksterActor, `🪞 ${reflectedTarget.username} kişisinin eylemini yansıtıp geri çevirdin.`);
    }

    propagateLoverDeaths(room, killedList);

    hideCleanedDeathRoles(room.players, killedList, cleanedTargetIds);
    cleanedTargetIds.forEach(targetId => {
        const target = room.players.find(player => player.id === targetId);
        const cleanerId = Object.entries(actions).find(([, action]) => action.actionType === 'CLEAN' && action.targetId === targetId)?.[0];
        const cleaner = room.players.find(player => player.id === cleanerId);
        if (cleaner && cleaner.isAlive && target) {
            emitRoleActionMessage(cleaner, `${target.username} adlı kişinin evini temizledin.`);
        }
    });

    ritualistGuesses.forEach(({ actor, targetId, guessedRole }) => {
        const target = room.players.find(player => player.id === targetId);
        const result = recordRitualistGuess(actor, target, guessedRole);
        let text;
        if (result.result === 'correct') {
            text = `🔮 ${target.username} kişisinin rolünü doğru tahmin ettin! İlerleme: ${result.correctCount}/${actor.ritualistRequiredGuesses}.`;
        } else if (result.result === 'incorrect') {
            text = `🔮 ${target ? target.username : 'Hedef'} kişisinin rolünü yanlış tahmin ettin.`;
        } else if (result.result === 'already-guessed') {
            text = '🔮 Bu oyuncunun rolünü daha önce doğru tahmin ettin.';
        } else {
            text = '🔮 Tahmin hedefi artık bulunamadı.';
        }
        io.to(actor.id).emit('chatMessage', { sender: '[RİTÜELCİ]', text, type: 'green' });
    });

    if (killedList.length === 0) {
        io.to(roomCode).emit('systemAnnounce', '[SİSTEM] 🛡️ Bu gece kimse ölmedi.');
    } else {
        killedList.forEach(k => {
            const roleStr = k.hiddenRole ? 'GİZLİ' : getDeadRoleLabel(k.player);
            io.to(roomCode).emit('systemAnnounce', `[SİSTEM] 💀 ${k.player.username} katledildi! Rolü: ${roleStr} (${k.killer} tarafından)`);
        });
    }

    if (gozcuActor && gozcuTarget) {
        const visitors = Object.entries(actions)
            .filter(([aId, act]) => act.targetId === gozcuTarget && !act.noVisit && aId !== gozcuActor.id)
            .map(([aId]) => room.players.find(p => p.id === aId))
            .filter(p => {
                if (!p) return false;
                const role = getActionRole(p.id, actions[p.id]);
                const visibleNeutralEzici = role === EZICI_PATRON_ROLE && getEziciPatronStage(p) < 3;
                return (!NEUTRAL_ROLES.includes(role) || visibleNeutralEzici) &&
                    role !== 'Seri Katil' &&
                    !(role === LOST_HAIN_ROLE && gozcuTarget === actions[p.id]?.targetId);
            })
            .map(p => p.username);

        const targetP = room.players.find(p => p.id === gozcuTarget);
        const reportText = visitors.length > 0 
            ? `🔍 Gözcü Raporu: Bu gece ${targetP ? targetP.username : 'Hedef'} kişisinin evine gidenler: ${visitors.join(', ')}`
            : `🔍 Gözcü Raporu: Bu gece ${targetP ? targetP.username : 'Hedef'} kişisinin evine kimse gitmedi.`;

        emitRoleActionMessage(gozcuActor, reportText);
        io.to(gozcuActor.id).emit('chatMessage', { sender: '[GÖZCÜ RAPORU]', text: reportText, type: 'green' });
    }

    if (ayakciActor && ayakciTarget) {
        const visitedAct = actions[ayakciTarget];
        const targetP = room.players.find(p => p.id === ayakciTarget);
        let reportText = '';

        if (visitedAct && !visitedAct.noVisit && visitedAct.targetId && targetP && !NEUTRAL_ROLES.includes(targetP.role) && targetP.role !== 'Seri Katil' && targetP.role !== LOST_HAIN_ROLE) {
            const destP = room.players.find(p => p.id === visitedAct.targetId);
            reportText = `👟 Ayakçı Raporu: ${targetP.username} bu gece ${destP ? destP.username : 'Bilinmeyen'} kişisinin evine gitti.`;
        } else {
            reportText = `👟 Ayakçı Raporu: ${targetP ? targetP.username : 'Hedef'} bu gece evinden dışarı çıkmadı.`;
        }

        emitRoleActionMessage(ayakciActor, reportText);
        io.to(ayakciActor.id).emit('chatMessage', { sender: '[AYAKÇI RAPORU]', text: reportText, type: 'green' });
    }

    if (shadowActor && shadowTarget) {
        const target = room.players.find(p => p.id === shadowTarget);
        if (target) {
            shadowActor.shadowRole = { targetId: target.id, role: target.role };
            emitRoleActionMessage(shadowActor, `🌑 ${target.username} adlı kişinin rolünü öğrendin: ${target.role}.`);
            io.to(shadowActor.id).emit('chatMessage', { sender: '[GÖLGE AJANI]', text: `🌑 ${target.username} adlı kişinin rolünü öğrendin: ${target.role}. Sabah evinin üstünde görünecek.`, type: 'green' });
        }
    }

    Object.entries(room.nightActions || {}).forEach(([actorId, act]) => {
        const actor = room.players.find(p => p.id === actorId);
        if (!actor || !actor.isAlive || act.actionType !== 'WIZARD') return;
        const controlled = room.players.find(p => p.id === act.controlledId);
        const target = room.players.find(p => p.id === act.targetId);
        if (controlled && target) {
            io.to(actor.id).emit('chatMessage', { sender: '[BÜYÜCÜ HAIN]', text: buildWizardMorningMessage(controlled.role, target.username), type: 'green' });
        }
    });

    if (kahinActor && kahinTarget) {
        const target = room.players.find(p => p.id === kahinTarget);
        const hiddenVisitors = Object.entries(actions)
            .filter(([actorId, act]) => act.targetId === kahinTarget && !act.noVisit && actorId !== kahinActor.id && cleanedTargetIds.has(actorId));
        const visitorRoles = Object.entries(actions)
            .filter(([actorId, act]) => act.targetId === kahinTarget && !act.noVisit && actorId !== kahinActor.id && !cleanedTargetIds.has(actorId))
            .map(([actorId, act]) => getActionRole(actorId, act))
            .filter((role, index, roles) => roles.indexOf(role) === index);
        const reportText = visitorRoles.length > 0
            ? `🔮 ${target ? target.username : 'Hedef'} kişisinin evine gelen roller: ${visitorRoles.join(', ')}`
            : hiddenVisitors.length > 0
                ? '🔮 Temizlikçi tarafından temizlenen oyuncuların rolleri tespit edilemedi.'
                : `🔮 ${target ? target.username : 'Hedef'} kişisinin evine bu gece kimse gelmedi.`;
        emitRoleActionMessage(kahinActor, reportText);
        io.to(kahinActor.id).emit('chatMessage', { sender: '[KAHİN KÖYLÜ RAPORU]', text: reportText, type: 'green' });
    }

    detectiveQueries.forEach(({ targetId, actor, category }) => {
        if (!targetId || !Object.hasOwn(DETECTIVE_CATEGORIES, category)) return;
        const target = room.players.find(player => player.id === targetId);
        if (target) {
            const reportText = cleanedTargetIds.has(targetId)
                ? 'Hedefiniz temizlenmiştir.'
                : `🕵️ Dedektif Raporu: ${target.username} için "${DETECTIVE_CATEGORIES[category]}" sonucu: ${getDetectiveAnswer(target, category) ? 'EVET' : 'HAYIR'}.`;
            emitRoleActionMessage(actor, reportText);
            io.to(actor.id).emit('chatMessage', { sender: '[DEDEKTİF RAPORU]', text: reportText, type: 'green' });
        }
    });

    spreadSickness(room);
    prepareCarrierTransformation(room);
    const survivingEzici = room.players.find(player => player.isAlive && player.role === EZICI_PATRON_ROLE);
    if (survivingEzici) {
        const oldStage = getEziciPatronStage(survivingEzici);
        const playerCount = room.startingPlayerCount || room.players.length;
        advanceEziciPatronAfterNight(survivingEzici, playerCount, eziciKillsThisNight);
        if (survivingEzici.eziciPatronStage !== oldStage) {
            io.to(survivingEzici.id).emit('chatMessage', {
                sender: '[EZİCİ PATRON]',
                text: `Ezici Patron ${survivingEzici.eziciPatronStage}. aşamaya ulaştı.`,
                type: 'green'
            });
        }
    }
}

function checkGunPass(room, deadPlayer) {
    if (deadPlayer.hasGun) {
        deadPlayer.hasGun = false;
        assignGuns(room);
    }
    if (deadPlayer.hasCultGun) {
        deadPlayer.hasCultGun = false;
        const recipient = getCultWeaponRecipient(room.players, deadPlayer.id);
        if (recipient) {
            recipient.hasCultGun = true;
            io.to(recipient.id).emit('systemAnnounce', '[TARİKAT] Tarikat silahı sana geçti.');
        }
    }
}

function propagateLoverDeaths(room, killedList = null) {
    const newlyDead = room.players.filter(player => !player.isAlive && player.isLover);
    const processed = new Set();
    while (newlyDead.length > 0) {
        const deadPlayer = newlyDead.shift();
        if (processed.has(deadPlayer.id)) continue;
        processed.add(deadPlayer.id);
        const partner = room.players.find(player => player.id === deadPlayer.loverPartnerId);
        if (partner && partner.isAlive) {
            partner.isAlive = false;
            if (partner.role === 'Avcı Köylü') {
                partner.hunterStand = true;
                partner.hunterStandUsed = false;
                room.hunterStand = { playerId: partner.id, expiresAt: 0 };
            }
            checkGunPass(room, partner);
            if (killedList) killedList.push({ player: partner, killer: 'Aşık bağı', hiddenRole: false });
            newlyDead.push(partner);
        }
    }
}

function includeParasiteVictory(result, parasite) {
    if (!parasite || result.winner.includes('KASABA') || result.winner.includes('PARAZİT YİĞİT')) return result;
    return {
        winner: `${result.winner} VE PARAZİT YİĞİT`,
        msg: `${result.msg} 🕯️ ${parasite.username} hayatta kaldığı için Parazit Yiğit olarak kazandı.`
    };
}

function emitGameOver(roomCode, result) {
    const room = rooms[roomCode];
    if (room) room.previousGameRoles = getPreviousGameRoles(room);
    const allyWon = room && room.players.some(player => player.role === 'Müttefik' && player.allyTargetId && room.players.some(target => target.id === player.allyTargetId && target.isAlive));
    let finalResult = allyWon && !result.winner.includes('MÜTTEFİK')
        ? { winner: `${result.winner} VE MÜTTEFİK`, msg: `${result.msg} 🤝 Müttefik de kazandı!` }
        : result;
    const survivingParasite = room && room.players.find(player => player.role === PARASITE_ROLE && player.isAlive);
    finalResult = includeParasiteVictory(finalResult, survivingParasite);
    io.to(roomCode).emit('gameOver', finalResult);
}

function getAdditionalWinners(room, alivePlayers) {
    const loverPair = room.loverPair || [];
    const aliveLovers = loverPair.filter(playerId => alivePlayers.some(player => player.id === playerId));
    const ally = room.players.find(player => player.role === 'Müttefik');

    return {
        loversWon: aliveLovers.length === 2,
        allyWon: Boolean(ally && ally.allyTargetId && alivePlayers.some(player => player.id === ally.allyTargetId)),
        loverPairIncludesHain: loverPair.some(playerId => {
            const player = room.players.find(candidate => candidate.id === playerId);
            return isHainPlayer(player);
        })
    };
}

function withAdditionalWinners(result, room, alivePlayers) {
    const additionalWinners = getAdditionalWinners(room, alivePlayers);
    const winnerNames = [result.winner];
    const loversBlockedByWinner = ['KUNDAKÇI', 'SERİ KATİL', 'EZİCİ PATRON', 'JESTER'].some(winner => result.winner.includes(winner));
    if (additionalWinners.loversWon && !loversBlockedByWinner && !winnerNames.includes('AŞIKLAR')) winnerNames.push('AŞIKLAR');
    if (additionalWinners.allyWon && !winnerNames.includes('MÜTTEFİK')) winnerNames.push('MÜTTEFİK');

    return {
        winner: winnerNames.join(' VE '),
        msg: additionalWinners.loversWon && !result.msg.includes('Aşıklar')
            ? `${result.msg} 💗 Aşıklar da kazandı!`
            : result.msg
    };
}

function hasHainMajority(aliveHainCount, alivePlayerCount) {
    return aliveHainCount >= alivePlayerCount - aliveHainCount;
}

function getLoverVictoryResult(room, alivePlayers) {
    const loverPair = room.loverPair || [];
    const aliveLovers = loverPair.filter(playerId => alivePlayers.some(player => player.id === playerId));
    if (aliveLovers.length !== 2 || alivePlayers.length > 3) return null;
    if (alivePlayers.some(player => ['Kundakçı', 'Seri Katil', EZICI_PATRON_ROLE, 'Jester'].includes(player.role))) return null;

    const hasLivingCult = alivePlayers.some(isCultPlayer);
    const hasLivingHain = alivePlayers.some(player => !isCultPlayer(player) && isHainPlayer(player));
    if (hasAzizVictoryBlock(room) && (hasLivingCult || hasLivingHain)) return null;
    return {
        winner: hasLivingCult ? 'TARİKAT' : (hasLivingHain ? 'HAİNLER' : 'AŞIKLAR'),
        msg: '💗 Aşıklar birlikte hayatta kaldı ve kazandı!'
    };
}

function checkWinCondition(roomCode) {
    const room = rooms[roomCode];
    if (!room) return false;

    const alivePlayers = room.players.filter(p => p.isAlive);
    const ritualistWinner = getRitualistWinner(room.players);
    if (ritualistWinner) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, {
            winner: 'RİTÜELCİ',
            msg: `🔮 ${ritualistWinner.username} yeterli sayıda rolü doğru tahmin ederek Ritüelci olarak kazandı!`
        });
        return true;
    }

    const aliveHain = alivePlayers.filter(p => !isCultPlayer(p) && p.role && ALL_HAIN_ROLES.includes(p.role) && ![LOST_HAIN_ROLE, ARAYA_SIZAN_ROLE].includes(p.role));
    const aliveLostHain = alivePlayers.filter(p => !isCultPlayer(p) && p.role === LOST_HAIN_ROLE);
    const aliveHainKoylu = alivePlayers.filter(isHainKoyluPlayer);
    const aliveHainTeam = alivePlayers.filter(isCountedHain);
    const aliveSK = alivePlayers.filter(p => p.role === 'Seri Katil');
    const aliveKundakci = alivePlayers.filter(p => p.role === 'Kundakçı');
    const aliveEziciPatron = alivePlayers.filter(p => p.role === EZICI_PATRON_ROLE);
    const aliveCult = alivePlayers.filter(isCultPlayer);
    const aliveBaskan = alivePlayers.filter(p => p.role === 'Başkan');

    const townLeaderBlocksEvilWin = aliveBaskan.length > 0 || hasSheriffVictoryBlock(room) || hasAzizVictoryBlock(room);
    const aliveEvils = [...aliveHain, ...aliveHainKoylu, ...aliveLostHain, ...aliveSK, ...aliveKundakci, ...aliveEziciPatron, ...aliveCult];

    if (aliveLostHain.length === 1 && alivePlayers.length === 1 && !townLeaderBlocksEvilWin) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, withAdditionalWinners({ winner: 'KAYIP HAİN', msg: '🕳️ Kayıp Hain herkesten uzun hayatta kaldı ve kazandı!' }, room, alivePlayers));
        return true;
    }

    const loverVictoryResult = getLoverVictoryResult(room, alivePlayers);
    if (loverVictoryResult) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, withAdditionalWinners(loverVictoryResult, room, alivePlayers));
        return true;
    }

    if (aliveHainKoylu.length === 1 && aliveHainTeam.length === 1) {
        if (room.hainKoyluCountdown == null) room.hainKoyluCountdownPending = true;
        if (room.phase === 'DAY' && room.hainKoyluCountdownPending) {
            updateHainKoyluCountdown(roomCode);
        }
    } else {
        room.hainKoyluCountdown = null;
        room.hainKoyluCountdownPending = false;
    }

    // 1. Berabere (Herkes Öldü)
    if (alivePlayers.length === 0) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, { winner: 'BERABERE', msg: '🤝 Herkes öldü! Oyun berabere sonuçlandı.' });
        return true;
    }

    if (aliveEziciPatron.length === 1 && alivePlayers.length === 1 && !townLeaderBlocksEvilWin) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, withAdditionalWinners({
            winner: 'EZİCİ PATRON',
            msg: `💥 ${aliveEziciPatron[0].username} tek başına hayatta kaldı ve Ezici Patron olarak kazandı!`
        }, room, alivePlayers));
        return true;
    }

    if (hasCultVictory(room, alivePlayers)) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, withAdditionalWinners({ winner: 'TARİKAT', msg: '🕯️ Tarikat diğer tehditleri ortadan kaldırıp çoğunluğu elde etti ve kazandı!' }, room, alivePlayers));
        return true;
    }

    // 2. Kasaba Zaferi (Tüm tehditler yok edildi)
    if (aliveEvils.length === 0) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, withAdditionalWinners({ winner: 'KASABA', msg: '🎉 Bütün hainler ve tehditler yok edildi! Kasaba kazandı!' }, room, alivePlayers));
        return true;
    }

    // 3. Kundakçı Zaferi
    if (aliveKundakci.length > 0 && aliveLostHain.length === 0 && aliveHain.length === 0 && aliveSK.length === 0 && aliveEziciPatron.length === 0 && aliveCult.length === 0 && alivePlayers.length <= 2 && !townLeaderBlocksEvilWin) {
        clearInterval(room.timer);
        sendGameState(roomCode);
        emitGameOver(roomCode, { winner: 'KUNDAKÇI', msg: '🔥 Kundakçı köyü küle çevirdi ve tek başına kazandı!' });
        return true;
    }

    // 4. Seri Katil Zaferi
    if (aliveSK.length > 0 && aliveLostHain.length === 0 && aliveHain.length === 0 && aliveKundakci.length === 0 && aliveEziciPatron.length === 0 && aliveCult.length === 0) {
        const othersCount = alivePlayers.length - aliveSK.length;
        if (aliveSK.length >= othersCount && !townLeaderBlocksEvilWin) {
            clearInterval(room.timer);
            sendGameState(roomCode);
            emitGameOver(roomCode, { winner: 'SERİ KATİL', msg: '🔪 Seri Katil köydeki herkesi avladı ve kazandı!' });
            return true;
        }
    }

    // 5. Hainler Zaferi
    const allHainCount = aliveHain.length + aliveHainKoylu.length;
    if (allHainCount > 0 && aliveSK.length === 0 && aliveKundakci.length === 0 && aliveEziciPatron.length === 0 && aliveCult.length === 0) {
        if (hasHainMajority(allHainCount, alivePlayers.length) && !townLeaderBlocksEvilWin && !(aliveHainKoylu.length === 1 && aliveHainTeam.length === 1)) {
            clearInterval(room.timer);
            sendGameState(roomCode);
            emitGameOver(roomCode, withAdditionalWinners({ winner: 'HAİNLER', msg: '👹 Hainler kasabada çoğunluğu ele geçirdi ve kazandı!' }, room, alivePlayers));
            return true;
        }
    }

    return false;
}

const PORT = process.env.PORT || 3000;

if (require.main === module) {
    server.listen(PORT, () => {
        console.log(`Village of Chaos sunucusu ${PORT} portunda çalışıyor.`);
    });
}

module.exports = {
    buildWizardMorningMessage,
    getPreviousGameRoles,
    isWizardControlAction,
    canBePutToSleep,
    canWizardTarget,
    getVisibleShadowRole,
    updateNoDeathStreak,
    canUseAdditionalNightAction,
    canUseAllyProtection,
    getAllyProtectionLimit,
    getTriggerHainTargetCandidates,
    isTriggerHainGuessCorrect,
    getAdditionalWinners,
    withAdditionalWinners,
    hasHainMajority,
    getLoverVictoryResult,
    buildRandomRolePool,
    pickRandomRoleSet,
    canRoleUseAttack,
    canParasiteChooseBody,
    possessParasiteBody,
    advanceParasitePossession,
    chooseParasiteFakeRole,
    includeParasiteVictory,
    getEziciPatronStage,
    advanceEziciPatronStage,
    advanceEziciPatronAfterNight,
    canHunterSpeakPublicly,
    DETECTIVE_CATEGORIES,
    getDetectiveAnswer,
    getSheriffShotOutcome,
    canSheriffShootOnDay,
    hasSheriffVictoryBlock,
    getVoteWeight,
    getAzizAccusationBonus,
    getAzizGuiltyBonus,
    getVoteCounts,
    canAzizUseDayPower,
    applyAzizDayPower,
    applyAzizNightBonus,
    hasAzizVictoryBlock,
    getCultActionMode,
    isCultConversionTarget,
    getCultWeaponRecipient,
    isCarrierShieldActive,
    hasAutomaticShield,
    canRoleKillShieldedRole,
    roleHasAutomaticShield,
    getRitualistTargetCount,
    recordRitualistGuess,
    getRitualistWinner,
    getExecutionerTargetCandidates,
    getExecutionerWinner,
    getCleanedTargetIds,
    canSeeCleanedMarker,
    hideCleanedDeathRoles,
    canCleanerCleanTarget,
    hasCultVictory,
    assignCultRoles,
    isHainPlayer,
    canBeLover,
    shouldVigilanteDieAfterShot,
    buildMixerChatDeliveries,
    buildSpyChatDeliveries,
    getNightChatNoticeRecipients,
    selectSpyListening,
    canAstralUseRole,
    canAstralUseDetectiveCategory,
    getAstralSources,
    hasNecromancerRoleConflict,
    assignGuns,
    getUnusedRoleOptions,
    spreadSickness
};