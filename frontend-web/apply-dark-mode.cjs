const fs = require('fs');
const path = require('path');

const filesToUpdate = [
    'src/pages/passenger/Profile.tsx',
    'src/pages/passenger/MyBookings.tsx',
    'src/pages/passenger/PastTrips.tsx',
    'src/pages/passenger/Payments.tsx',
    'src/pages/chat/Chat.tsx'
];

const mappings = [
    { from: 'bg-white', to: 'bg-white dark:bg-slate-900' },
    { from: 'bg-slate-50/50', to: 'bg-slate-50/50 dark:bg-slate-900/50' },
    { from: 'bg-slate-50/30', to: 'bg-slate-50/30 dark:bg-slate-900/30' },
    { from: 'bg-slate-50/10', to: 'bg-slate-50/10 dark:bg-slate-900/10' },
    { from: 'bg-slate-50', to: 'bg-slate-50 dark:bg-slate-800/50' },
    { from: 'bg-slate-100', to: 'bg-slate-100 dark:bg-slate-800' },
    { from: 'bg-slate-200', to: 'bg-slate-200 dark:bg-slate-700' },
    { from: 'text-slate-900', to: 'text-slate-900 dark:text-white' },
    { from: 'text-slate-800', to: 'text-slate-800 dark:text-slate-100' },
    { from: 'text-slate-700', to: 'text-slate-700 dark:text-slate-200' },
    { from: 'text-slate-600', to: 'text-slate-600 dark:text-slate-300' },
    { from: 'text-slate-500', to: 'text-slate-500 dark:text-slate-400' },
    { from: 'text-slate-400', to: 'text-slate-400 dark:text-slate-500' },
    { from: 'text-slate-300', to: 'text-slate-300 dark:text-slate-600' },
    { from: 'border-slate-50', to: 'border-slate-50 dark:border-slate-800/50' },
    { from: 'border-slate-100', to: 'border-slate-100 dark:border-slate-800' },
    { from: 'border-slate-200', to: 'border-slate-200 dark:border-slate-700' },
    { from: 'border-slate-300', to: 'border-slate-300 dark:border-slate-600' },
    { from: 'divide-slate-50', to: 'divide-slate-50 dark:divide-slate-800' },
    { from: 'divide-slate-100', to: 'divide-slate-100 dark:divide-slate-800' },
    { from: 'ring-white', to: 'ring-white dark:ring-slate-900' }
];

filesToUpdate.forEach(filePath => {
    const fullPath = path.join(__dirname, filePath);
    if (fs.existsSync(fullPath)) {
        let content = fs.readFileSync(fullPath, 'utf8');
        
        for (const {from, to} of mappings) {
            // Escape special chars for regex (namely: /)
            const escapedFrom = from.replace(/[\/]/g, '\\/'); // e.g. bg-slate-50\/50
            // (?<!dark:) = negative lookbehind to not match `dark:bg-white`
            // \b = word boundary, but note that `/` is not a word character so we must be careful with boundary on it.
            // If the string contains a '/', we match it literally.
            // (?![\/-]) = negative lookahead to not match if followed by a dash or slash.
            let regexStr;
            if (from.includes('/')) {
                regexStr = `(?<!dark:)\\b${from.replace('/', '\\/')}(?![-/])`;
            } else {
                regexStr = `(?<!dark:)\\b${from}\\b(?![-/])`;
            }
            const regex = new RegExp(regexStr, 'g');
            content = content.replace(regex, to);
        }
        
        // Add transition-colors to the main wrappers if not present
        content = content.replace(/className="min-h-screen([^"]*)"/g, 'className="min-h-screen$1 transition-colors duration-200"');
        content = content.replace(/className="h-\[calc([^"]*)"/g, 'className="h-[calc$1 transition-colors duration-200"');
        
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated ${filePath}`);
    } else {
        console.log(`File not found: ${filePath}`);
    }
});
