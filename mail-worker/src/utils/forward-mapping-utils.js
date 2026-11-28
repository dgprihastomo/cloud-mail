import verifyUtils from './verify-utils.js';

function parseRaw(raw) {
	if (!raw) {
		return {};
	}
	if (typeof raw === 'string') {
		try {
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
		} catch {
			return {};
		}
	}
	return typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

function normalizeEmailList(input) {
	const items = Array.isArray(input)
		? input
		: String(input || '').split(/[,，]/);

	const seen = new Set();
	const result = [];

	for (const item of items) {
		const email = String(item || '').trim().toLowerCase();
		if (!email || !verifyUtils.isEmail(email) || seen.has(email)) {
			continue;
		}
		seen.add(email);
		result.push(email);
	}

	return result;
}

function isForwardMappingConfigured(raw) {
	const parsed = parseRaw(raw);
	if (typeof parsed.enabled === 'boolean') {
		return true;
	}
	if (parsed.rules && typeof parsed.rules === 'object' && Object.keys(parsed.rules).length > 0) {
		return true;
	}
	if (Array.isArray(parsed.defaultTargets) && parsed.defaultTargets.length > 0) {
		return true;
	}
	return false;
}

function normalizeForwardMapping(raw) {
	const parsed = parseRaw(raw);
	const rules = {};

	if (parsed.rules && typeof parsed.rules === 'object' && !Array.isArray(parsed.rules)) {
		for (const [sourceRaw, targetsRaw] of Object.entries(parsed.rules)) {
			const source = String(sourceRaw || '').trim().toLowerCase();
			if (!source || !verifyUtils.isEmail(source)) {
				continue;
			}
			const targets = normalizeEmailList(targetsRaw).filter(target => target !== source);
			if (targets.length > 0) {
				rules[source] = targets;
			}
		}
	}

	const defaultTargets = normalizeEmailList(parsed.defaultTargets);

	return {
		enabled: Boolean(parsed.enabled),
		rules,
		defaultTargets
	};
}

function parseLegacyForwardMapping(rawEnv) {
	const parsed = parseRaw(rawEnv);
	const rules = {};

	for (const [sourceRaw, targetsRaw] of Object.entries(parsed)) {
		const source = String(sourceRaw || '').trim().toLowerCase();
		if (!source) {
			continue;
		}
		const targets = normalizeEmailList(targetsRaw).filter(target => target !== source);
		if (targets.length > 0) {
			rules[source] = targets;
		}
	}

	return rules;
}

function resolveForwardTargets({ toEmail, forwardMapping, envForwardMapping, getBaseEmail }) {
	const to = String(toEmail || '').trim().toLowerCase();
	if (!to) {
		return { targets: [], source: 'none', configured: false };
	}

	const base = typeof getBaseEmail === 'function'
		? String(getBaseEmail(to) || '').trim().toLowerCase()
		: '';

	if (isForwardMappingConfigured(forwardMapping)) {
		const mapping = normalizeForwardMapping(forwardMapping);
		if (!mapping.enabled) {
			return { targets: [], source: 'setting-disabled', configured: true };
		}

		let rawTargets = mapping.rules[to];
		let source = 'setting-rule';

		if ((!rawTargets || rawTargets.length === 0) && base && base !== to) {
			rawTargets = mapping.rules[base];
		}

		if (!rawTargets || rawTargets.length === 0) {
			rawTargets = mapping.defaultTargets;
			source = rawTargets.length > 0 ? 'setting-default' : 'setting-none';
		}

		const targets = normalizeEmailList(rawTargets).filter(target => target !== to);
		return { targets, source, configured: true };
	}

	if (!envForwardMapping) {
		return { targets: [], source: 'none', configured: false };
	}

	const legacyRules = parseLegacyForwardMapping(envForwardMapping);
	let rawTargets = legacyRules[to];
	let source = 'env-rule';

	if ((!rawTargets || rawTargets.length === 0) && base && base !== to) {
		rawTargets = legacyRules[base];
	}

	if (!rawTargets || rawTargets.length === 0) {
		rawTargets = legacyRules['*'] || legacyRules['default'] || [];
		source = rawTargets.length > 0 ? 'env-default' : 'none';
	}

	const targets = normalizeEmailList(rawTargets).filter(target => target !== to);
	return { targets, source, configured: false };
}

const forwardMappingUtils = {
	parseRaw,
	normalizeEmailList,
	isForwardMappingConfigured,
	normalizeForwardMapping,
	parseLegacyForwardMapping,
	resolveForwardTargets
};

export default forwardMappingUtils;
