import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

/**
 * Shared GEMINI_API_KEY resolver for both English AI Tutor & Exam AI Coach.
 */
export function getGeminiApiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (key && !key.includes('your_') && key.trim().length > 10) {
    return key.trim();
  }

  const candidatePaths = [
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../.env'),
    path.resolve(process.cwd(), '.env'),
  ];

  for (const envPath of candidatePaths) {
    try {
      if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8');
        for (const line of content.split('\n')) {
          const trimmed = line.trim();
          if (trimmed.startsWith('GEMINI_API_KEY=')) {
            const val = trimmed.replace('GEMINI_API_KEY=', '').trim().replace(/^['"]|['"]$/g, '');
            if (val && !val.includes('your_') && val.length > 10) {
              process.env.GEMINI_API_KEY = val;
              return val;
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}
