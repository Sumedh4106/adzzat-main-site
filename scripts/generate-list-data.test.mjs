import { describe, it, expect } from 'vitest';
import {
    parseCsv,
    toRecords,
    clean,
    list,
    locations,
    safeUrl,
    urlList,
    tristate,
    providerStatus,
    scrubSourceMentions,
    classifyOffering,
    featuredFor,
    regionsFor,
    modalitiesFor,
    datasetModalities,
    sampleState,
    datasetTypes,
    environmentTypes,
    benchmarkTypes,
    accessFor,
} from './generate-list-data.mjs';

describe('csv', () => {
    it('handles quoted fields containing commas, quotes and newlines', () => {
        expect(parseCsv('a,b\n"one, two","he said ""hi""\nsecond line"\n')).toEqual([
            ['a', 'b'],
            ['one, two', 'he said "hi"\nsecond line'],
        ]);
    });

    it('toRecords keys rows by the header, strips BOM and skips blank lines', () => {
        expect(toRecords('﻿Name,City\nMercor,SF\n,\nSurge,NYC\n')).toEqual([
            { Name: 'Mercor', City: 'SF' },
            { Name: 'Surge', City: 'NYC' },
        ]);
    });
});

describe('cell normalisation', () => {
    it('clean() nulls placeholders and keeps real values', () => {
        expect(clean('No verified company X found')).toBeNull();
        expect(clean('No public sample listed by Pavlov')).toBeNull();
        expect(clean('Unknown')).toBeNull();
        expect(clean(' Mercor ')).toBe('Mercor');
    });

    it('list/locations split, dedupe and alias', () => {
        expect(list('SF; NYC ;SF;')).toEqual(['SF', 'NYC']);
        expect(locations('San Francisco; NYC; SF; New York')).toEqual(['SF', 'NYC']);
    });

    it('safeUrl/urlList accept http(s) only', () => {
        expect(safeUrl('https://x.com/a')).toBe('https://x.com/a');
        expect(safeUrl('javascript:alert(1)')).toBeNull();
        expect(urlList('https://x.com/a; javascript:x; https://x.com/b')).toEqual(['https://x.com/a', 'https://x.com/b']);
    });

    it('tristate and providerStatus normalise sheet wording', () => {
        expect(tristate('Samples ready')).toBe('yes');
        expect(tristate('Catalog listing / add to quote')).toBe('limited');
        expect(tristate('No')).toBe('no');
        expect(providerStatus('Outside current Pavlov')).toBe('Active');
        expect(providerStatus('Acquired / historical')).toBe('Acquired');
    });

    it('scrubSourceMentions removes attribution phrasing', () => {
        expect(scrubSourceMentions('AI training company listed by Pavlov; details limited.')).toBe('AI training company; details limited.');
        expect(scrubSourceMentions("Per Pavlov's List, team is 1-10")).toBe('Per our research, team is 1-10');
    });
});

describe('classifyOffering', () => {
    it('detects benchmarks by name', () => {
        expect(classifyOffering('SWE-Bench Pro', '')).toBe('benchmark');
        expect(classifyOffering('Vals Index', '')).toBe('benchmark');
        expect(classifyOffering('Arena Model Evaluations', '')).toBe('benchmark');
        expect(classifyOffering('ReasonCore Benchmarks', '')).toBe('benchmark');
    });

    it('keeps environments and data offerings as environments', () => {
        expect(classifyOffering('Coding RL Environments', '')).toBe('environment');
        expect(classifyOffering('Expert Data + Evals / RL Environment Work', '')).toBe('environment');
        expect(classifyOffering('Medical / Expert Evaluation & Finetuning Data', '')).toBe('environment');
        expect(classifyOffering('APEX-Agents', 'Expert-built benchmarks and simulated environments')).toBe('environment');
    });

    it('honours an explicit Asset Category column', () => {
        expect(classifyOffering('Anything', '', 'Benchmark')).toBe('benchmark');
        expect(classifyOffering('Anything Bench', '', 'Environment')).toBe('environment');
    });
});

describe('featuredFor / regionsFor / modalities', () => {
    it('maps keywords onto the launch quick filters', () => {
        expect(featuredFor('Code repositories and terminal tasks')).toEqual(['coding']);
        expect(featuredFor('Browser agent with tool use')).toEqual(['agents']);
        expect(featuredFor('Humanoid robot manipulation')).toEqual(['physical']);
        expect(featuredFor('Investment banking spreadsheets')).toEqual(['enterprise']);
        expect(featuredFor('Red-teaming and jailbreak safety')).toEqual(['safety']);
        expect(featuredFor('Plain text QA')).toEqual([]);
    });

    it('buckets places into regions', () => {
        expect(regionsFor(['SF', 'London'])).toEqual(['US', 'Europe']);
        expect(regionsFor(['Bangalore'])).toEqual(['India']);
        expect(regionsFor(['Saudi Arabia', 'Arabic'])).toEqual(['Middle East']);
        expect(regionsFor(['89+ languages where applicable'])).toEqual(['Global']);
        expect(regionsFor([])).toEqual([]);
    });

    it('infers RL modalities and normalises dataset modalities', () => {
        expect(modalitiesFor('Browser and desktop GUI tasks')).toEqual(['Computer Use']);
        expect(modalitiesFor('Repository coding agent')).toEqual(['Code']);
        expect(modalitiesFor('Domain reasoning tasks')).toEqual(['Text']);
        expect(datasetModalities(['Audio / Speech', 'Image / Text'])).toEqual(['Audio', 'Speech', 'Image', 'Text']);
    });
});

describe('sample + type + access classification', () => {
    it('sampleState follows the four standard states', () => {
        expect(sampleState({ viewUrl: 'https://a', sampleTristate: null })).toBe('public');
        expect(sampleState({ viewUrl: null, sampleTristate: 'limited' })).toBe('request');
        expect(sampleState({ viewUrl: null, sampleTristate: null, requestSampleUrl: 'https://r' })).toBe('request');
        expect(sampleState({ viewUrl: null, sampleTristate: 'no' })).toBe('none');
        expect(sampleState({ viewUrl: null, sampleTristate: null, requestUrl: 'https://c' })).toBe('none');
        expect(sampleState({ viewUrl: null, sampleTristate: null })).toBe('unknown');
    });

    it('datasetTypes reads raw/annotated/synthetic/commercial signals', () => {
        expect(datasetTypes({ rawAnnotated: 'Annotated', description: 'In-studio speech', commercial: 'Commercial / licensable' }))
            .toEqual(['Annotated', 'Human-generated', 'Licensed / Commercial']);
        expect(datasetTypes({ rawAnnotated: 'Raw / metadata', description: 'Synthetic scenes', commercial: 'Public research data' }))
            .toEqual(['Raw', 'Synthetic', 'Public']);
    });

    it('environmentTypes and benchmarkTypes map the sheet wording', () => {
        expect(environmentTypes({ customOts: 'Both / public asset + commercial offering', openSource: 'Yes', commercial: 'Commercial', lifecycle: 'Active / current research', haystack: 'agent tasks' }))
            .toEqual(['OTS + Custom', 'Open Source', 'Commercial', 'Research', 'Agentic']);
        expect(environmentTypes({ customOts: 'Custom / commercial; OTS unclear', openSource: 'No', commercial: 'Contact', lifecycle: 'Active', haystack: '' }))
            .toEqual(['Custom']);
        expect(benchmarkTypes('Vals Index')).toEqual(['Composite Index']);
        expect(benchmarkTypes('benchmarks.bio suite')).toEqual(['Benchmark Suite']);
        expect(benchmarkTypes('Arena')).toEqual(['Arena']);
        expect(benchmarkTypes('SWE-Bench Pro')).toEqual(['Benchmark']);
    });

    it('accessFor derives the access tags', () => {
        expect(accessFor({ sample: 'public', viewUrl: 'https://a', types: ['OTS + Custom', 'Open Source'], commercial: 'Commercial' }))
            .toEqual(['Public', 'Open Source', 'Commercial', 'OTS', 'Custom', 'Has Sample']);
        expect(accessFor({ sample: 'none', viewUrl: null, types: ['Custom'], commercial: 'Contact' }))
            .toEqual(['Custom', 'Request Access']);
    });
});
