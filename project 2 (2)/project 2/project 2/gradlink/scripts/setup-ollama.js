import fs from 'fs';

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://localhost:11434';

const models = [
    ['gradlink-advisor', 'Modelfile.advisor'],
    ['gradlink-cv-analyzer', 'Modelfile.cv-analyzer'],
    ['gradlink-interviewer', 'Modelfile.interviewer'],
    ['gradlink-recruiter', 'Modelfile.recruiter'],
];

function parseModelfile(file) {
    const text = fs.readFileSync(file, 'utf8');
    const from = text.match(/^FROM\s+(.+)$/m)?.[1]?.trim();
    const temperature = Number(text.match(/^PARAMETER\s+temperature\s+(.+)$/m)?.[1] || 0.2);
    const system = text.match(/SYSTEM\s+"""([\s\S]*?)"""/)?.[1]?.trim();

    if (!from || !system) {
        throw new Error(`Could not parse ${file}`);
    }

    return { from, temperature, system };
}

async function ollama(path, body) {
    const res = await fetch(`${OLLAMA_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });

    const text = await res.text();
    if (!res.ok) throw new Error(text);
    return text;
}

for (const [model, file] of models) {
    const spec = parseModelfile(file);
    console.log(`Creating ${model} from ${spec.from}...`);
    await ollama('/api/create', {
        model,
        from: spec.from,
        system: spec.system,
        parameters: { temperature: spec.temperature },
        stream: false,
    });
}

console.log('GradLink Ollama models are ready.');
