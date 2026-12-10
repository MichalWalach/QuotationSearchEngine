import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

function reconstructAbstract(invertedIndex: Record<string, number[]> | null): string {
	if (!invertedIndex) return 'No abstract available for this publication.';

	const words: string[] = [];
	for (const [word, positions] of Object.entries(invertedIndex)) {
		for (const pos of positions) {
			words[pos] = word;
		}
	}
	return words.join(' ');
}

function parseKeywords(raw: string): string[] {
	return raw
		.split(',')
		.map((k) => k.trim())
		.filter(Boolean)
		.map((k) => (k.includes(' ') ? `"${k}"` : k));
}

export const GET: RequestHandler = async ({ url }) => {
	const positiveRaw = url.searchParams.get('positive') ?? '';
	const negativeRaw = url.searchParams.get('negative') ?? '';
	const fromMonth = url.searchParams.get('fromMonth')?.trim() ?? '';
	const minCitationsRaw = url.searchParams.get('minCitations')?.trim() ?? '';

	const positiveTerms = parseKeywords(positiveRaw);
	const negativeTerms = parseKeywords(negativeRaw);

	if (positiveTerms.length === 0 && !fromMonth && !minCitationsRaw) {
		return json({ papers: [] });
	}

	const apiUrl = new URL('https://api.openalex.org/works');
	apiUrl.searchParams.set('per_page', '45');
	apiUrl.searchParams.set(
		'select',
		'id,title,publication_date,publication_year,cited_by_count,doi,authorships,abstract_inverted_index,relevance_score'
	);

	// 1. Boolean search query
	if (positiveTerms.length > 0) {
		let searchQuery =
			positiveTerms.length > 1 ? `(${positiveTerms.join(' AND ')})` : positiveTerms[0];

		if (negativeTerms.length > 0) {
			searchQuery += ' ' + negativeTerms.map((term) => `NOT ${term}`).join(' ');
		}

		apiUrl.searchParams.set('search', searchQuery);
	} else {
		// No keywords -> sort purely by citation count
		apiUrl.searchParams.set('sort', 'cited_by_count:desc');
	}

	// 2. Metadata filters
	const filters: string[] = [];

	if (/^\d{4}-(0[1-9]|1[0-2])$/.test(fromMonth)) {
		filters.push(`from_publication_date:${fromMonth}-01`);
	}

	const minCitations = Number.parseInt(minCitationsRaw, 10);
	if (!Number.isNaN(minCitations) && minCitations > 0) {
		filters.push(`cited_by_count:>${minCitations - 1}`);
	}

	if (filters.length > 0) {
		apiUrl.searchParams.set('filter', filters.join(','));
	}

	const res = await fetch(apiUrl.toString());

	if (!res.ok) {
		return json({ error: 'Failed to fetch from OpenAlex' }, { status: res.status });
	}

	const data = await res.json();

	let papers = (data.results ?? []).map((work: any) => ({
		id: work.id,
		title: work.title ?? 'Untitled',
		date: work.publication_date ?? work.publication_year ?? 'N/A',
		citations: work.cited_by_count ?? 0,
		relevance: work.relevance_score ?? 0,
		url: work.doi ?? work.id,
		authors: (work.authorships ?? [])
			.slice(0, 3)
			.map((a: any) => a.author?.display_name)
			.filter(Boolean)
			.join(', '),
		abstract: reconstructAbstract(work.abstract_inverted_index)
	}));

	// 3. Hybrid sort: 60% normalized relevance + 40% log-normalized citations
	if (positiveTerms.length > 0 && papers.length > 0) {
		const maxRel = Math.max(...papers.map((p: any) => p.relevance), 1);
		const maxLogCit = Math.max(...papers.map((p: any) => Math.log10(p.citations + 1)), 1);

		papers.sort((a: any, b: any) => {
			const scoreA =
				0.6 * (a.relevance / maxRel) + 0.4 * (Math.log10(a.citations + 1) / maxLogCit);
			const scoreB =
				0.6 * (b.relevance / maxRel) + 0.4 * (Math.log10(b.citations + 1) / maxLogCit);
			return scoreB - scoreA;
		});
	}

	return json({ papers });
};