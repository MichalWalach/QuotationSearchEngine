<script lang="ts">
	interface Paper {
		id: string;
		title: string;
		date: string | number;
		citations: number;
		relevance: number;
		url: string;
		authors: string;
		abstract: string;
	}

	let positive = $state('');
	let negative = $state('');
	let fromMonth = $state('');
	let minCitations = $state('');

	let papers = $state<Paper[]>([]);
	let loading = $state(false);
	let error = $state('');

	async function search(e: SubmitEvent) {
		e.preventDefault();
		if (!positive.trim() && !fromMonth && !minCitations) return;

		loading = true;
		error = '';

		const params = new URLSearchParams();
		if (positive.trim()) params.set('positive', positive.trim());
		if (negative.trim()) params.set('negative', negative.trim());
		if (fromMonth.trim()) params.set('fromMonth', fromMonth.trim());
		if (minCitations !== '') params.set('minCitations', String(minCitations));

		try {
			const res = await fetch(`/api/search?${params.toString()}`);
			const data = await res.json();

			if (!res.ok) {
				error = data.error ?? 'Something went wrong.';
				papers = [];
			} else {
				papers = data.papers;
			}
		} catch {
			error = 'Network error. Check your connection.';
		} finally {
			loading = false;
		}
	}
</script>

<main class="mx-auto max-w-7xl p-6">
	<h1 class="mb-6 text-3xl font-bold">Publication Abstract Viewer</h1>

	<form
		onsubmit={search}
		class="mx-auto mb-8 max-w-3xl space-y-4 rounded-lg border border-gray-200 bg-gray-50 p-5"
	>
		<div>
			<label for="positive" class="mb-1 block text-sm font-medium text-gray-700">
				Positive Keywords (comma-separated)
			</label>
			<input
				id="positive"
				type="text"
				bind:value={positive}
				placeholder="e.g., CRISPR, gene editing"
				class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:border-blue-500 focus:outline-none"
			/>
		</div>

		<div>
			<label for="negative" class="mb-1 block text-sm font-medium text-gray-700">
				Negative Keywords to Avoid (comma-separated)
			</label>
			<input
				id="negative"
				type="text"
				bind:value={negative}
				placeholder="e.g., cancer, mice"
				class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:border-blue-500 focus:outline-none"
			/>
		</div>

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="fromMonth" class="mb-1 block text-sm font-medium text-gray-700">
					Published In or After (YYYY-MM)
				</label>
				<input
					id="fromMonth"
					type="text"
					bind:value={fromMonth}
					placeholder="1970-01"
					maxlength="7"
					pattern="\d&#123;4&#125;-(0[1-9]|1[0-2])"
					title="Enter a valid year and month in YYYY-MM format (e.g., 1970-01)"
					class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:border-blue-500 focus:outline-none"
				/>
			</div>

			<div>
				<label for="minCitations" class="mb-1 block text-sm font-medium text-gray-700">
					Minimum Citations
				</label>
				<input
					id="minCitations"
					type="number"
					min="0"
					bind:value={minCitations}
					placeholder="e.g., 50"
					class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:border-blue-500 focus:outline-none"
				/>
			</div>
		</div>

		<button
			type="submit"
			disabled={loading}
			class="w-full rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
		>
			{loading ? 'Searching...' : 'Search Publications'}
		</button>
	</form>

	{#if error}
		<p class="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>
	{/if}

	<div class="grid grid-cols-1 gap-5 md:grid-cols-3">
		{#each papers as paper (paper.id)}
			<article class="flex flex-col rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
				<h2 class="text-base font-semibold text-blue-700 hover:underline">
					<a href={paper.url} target="_blank" rel="noopener noreferrer">
						{paper.title}
					</a>
				</h2>

				<p class="mt-1 text-xs text-gray-500">
					{paper.authors || 'Unknown authors'} • {paper.date} • {paper.citations} citations
				</p>

				<p class="mt-3 line-clamp-6 text-sm leading-relaxed text-gray-800">
					{paper.abstract}
				</p>
			</article>
		{/each}
	</div>
</main>