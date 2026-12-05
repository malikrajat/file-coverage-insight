import { CoverageParser } from '../parsers/CoverageParser';

// Mock data instead of reading from files
const mockCoverageSummary = `{
  "total": {
    "lines": { "total": 100, "covered": 85, "skipped": 0, "pct": 85 },
    "functions": { "total": 20, "covered": 18, "skipped": 0, "pct": 90 },
    "statements": { "total": 120, "covered": 102, "skipped": 0, "pct": 85 },
    "branches": { "total": 40, "covered": 32, "skipped": 0, "pct": 80 }
  },
  "src/app.component.ts": {
    "lines": { "total": 25, "covered": 22, "skipped": 0, "pct": 88 },
    "functions": { "total": 5, "covered": 5, "skipped": 0, "pct": 100 },
    "statements": { "total": 30, "covered": 27, "skipped": 0, "pct": 90 },
    "branches": { "total": 8, "covered": 6, "skipped": 0, "pct": 75 }
  },
  "src/app.service.ts": {
    "lines": { "total": 15, "covered": 12, "skipped": 0, "pct": 80 },
    "functions": { "total": 3, "covered": 2, "skipped": 0, "pct": 67 },
    "statements": { "total": 18, "covered": 15, "skipped": 0, "pct": 83 },
    "branches": { "total": 6, "covered": 4, "skipped": 0, "pct": 67 }
  }
}`;

const mockLcovData = `SF:src/app.component.ts
FN:5,AppComponent
FN:10,ngOnInit
FNDA:1,AppComponent
FNDA:1,ngOnInit
FNF:2
FNH:2
LF:25
LH:22
BRF:8
BRH:6
DA:1,1
DA:2,1
DA:25,0
end_of_record
SF:src/app.service.ts
FN:3,AppService
FNDA:1,AppService
FNF:1
FNH:1
LF:15
LH:12
BRF:6
BRH:4
DA:1,1
DA:15,0
end_of_record`;

const mockV8Data = `[
  {
    "scriptId": "123",
    "url": "file:///src/app.component.ts",
    "functions": [
      {
        "functionName": "AppComponent",
        "ranges": [{ "startOffset": 0, "endOffset": 100, "count": 1 }]
      },
      {
        "functionName": "ngOnInit",
        "ranges": [{ "startOffset": 150, "endOffset": 200, "count": 1 }]
      },
      {
        "functionName": "processData",
        "ranges": [{ "startOffset": 450, "endOffset": 500, "count": 0 }]
      }
    ]
  }
]`;

const mockIstanbulData = `{
  "src/app.component.ts": {
    "path": "src/app.component.ts",
    "statementMap": {
      "0": { "start": { "line": 1, "column": 0 }, "end": { "line": 1, "column": 20 } },
      "1": { "start": { "line": 5, "column": 0 }, "end": { "line": 5, "column": 25 } },
      "2": { "start": { "line": 25, "column": 0 }, "end": { "line": 25, "column": 22 } }
    },
    "fnMap": {
      "0": { "name": "AppComponent", "decl": { "start": { "line": 5, "column": 0 } } },
      "1": { "name": "processData", "decl": { "start": { "line": 25, "column": 0 } } }
    },
    "branchMap": {},
    "s": { "0": 1, "1": 1, "2": 0 },
    "f": { "0": 1, "1": 0 },
    "b": {}
  }
}`;

describe('CoverageParser', () => {
    let parser: CoverageParser;

    beforeEach(() => {
        parser = new CoverageParser();
    });

    describe('parseCoverageSummaryJson', () => {
        it('should parse coverage-summary.json correctly', () => {
            const result = parser.parseCoverageSummaryJson(mockCoverageSummary);

            expect(result.size).toBe(2); // Excluding 'total'

            const appComponent = result.get('src/app.component.ts');
            expect(appComponent).toBeDefined();
            expect(appComponent!.lines.percentage).toBe(88);
            expect(appComponent!.lines.total).toBe(25);
            expect(appComponent!.lines.covered).toBe(22);
            expect(appComponent!.functions.percentage).toBe(100);
            expect(appComponent!.statements.percentage).toBe(90);
            expect(appComponent!.branches.percentage).toBe(75);
        });

        it('should handle files with different coverage levels', () => {
            const result = parser.parseCoverageSummaryJson(mockCoverageSummary);

            const appService = result.get('src/app.service.ts');
            expect(appService).toBeDefined();
            expect(appService!.lines.percentage).toBe(80);
            expect(appService!.functions.percentage).toBe(67);

            // Only testing the files we have in mock data
        });

        it('should skip total entry', () => {
            const result = parser.parseCoverageSummaryJson(mockCoverageSummary);

            expect(result.has('total')).toBe(false);
        });

        it('should handle empty coverage summary', () => {
            const result = parser.parseCoverageSummaryJson('{}');
            expect(result.size).toBe(0);
        });

        it('should throw error for invalid JSON', () => {
            expect(() => parser.parseCoverageSummaryJson('invalid json')).toThrow();
        });
    });

    describe('parseLcovCoverage', () => {
        it('should parse LCOV format correctly', () => {
            const result = parser.parseLcovCoverage(mockLcovData);

            expect(result.size).toBe(2);

            const appComponent = result.get('src/app.component.ts');
            expect(appComponent).toBeDefined();
            expect(appComponent!.lines.percentage).toBe(88); // 22/25 lines
            expect(appComponent!.functions.percentage).toBe(100); // 2/2 functions
            expect(appComponent!.branches.percentage).toBe(75); // 6/8 branches
        });

        it('should handle multiple files in LCOV', () => {
            const result = parser.parseLcovCoverage(mockLcovData);

            expect(result.size).toBe(2);
            expect(result.has('src/app.component.ts')).toBe(true);
            expect(result.has('src/app.service.ts')).toBe(true);
        });

        it('should calculate percentages correctly', () => {
            const result = parser.parseLcovCoverage(mockLcovData);

            const appService = result.get('src/app.service.ts');
            expect(appService).toBeDefined();
            expect(appService!.lines.percentage).toBe(80); // 12/15 lines
            expect(appService!.functions.percentage).toBe(100); // 1/1 functions
            expect(appService!.branches.percentage).toBe(67); // 4/6 branches
        });

        it('should handle empty LCOV content', () => {
            const result = parser.parseLcovCoverage('');
            expect(result.size).toBe(0);
        });
    });

    describe('parseV8Coverage', () => {
        it('should parse V8 coverage format correctly', () => {
            const result = parser.parseV8Coverage(mockV8Data);

            expect(result.size).toBe(1);

            // V8 coverage uses file:// URLs, so check the actual key
            const keys = Array.from(result.keys());
            expect(keys.length).toBe(1);

            const appComponent = result.get(keys[0]);
            expect(appComponent).toBeDefined();
            expect(appComponent!.functions.total).toBe(3);
            expect(appComponent!.functions.covered).toBe(2); // 2 functions with count > 0
            expect(appComponent!.functions.percentage).toBe(67);
        });

        it('should handle functions with zero execution count', () => {
            const result = parser.parseV8Coverage(mockV8Data);

            const keys = Array.from(result.keys());
            const appComponent = result.get(keys[0]);
            expect(appComponent).toBeDefined();
            expect(appComponent!.functions.total).toBe(3);
            expect(appComponent!.functions.covered).toBe(2); // processData has count 0
            expect(appComponent!.functions.percentage).toBe(67);
        });

        it('should handle empty V8 coverage array', () => {
            const result = parser.parseV8Coverage('[]');
            expect(result.size).toBe(0);
        });

        it('should throw error for invalid V8 JSON', () => {
            expect(() => parser.parseV8Coverage('invalid json')).toThrow();
        });
    });

    describe('parseJsonCoverage (Istanbul)', () => {
        it('should parse Istanbul JSON coverage format', () => {
            const result = parser.parseJsonCoverage(mockIstanbulData);

            expect(result.size).toBe(1);

            const appComponent = result.get('src/app.component.ts');
            expect(appComponent).toBeDefined();
            expect(appComponent!.statements.percentage).toBe(67); // 2/3 statements covered
            expect(appComponent!.functions.percentage).toBe(50); // 1/2 functions covered
            expect(appComponent!.lines.details).toBeDefined();
            expect(appComponent!.lines.details!.length).toBeGreaterThan(0);
        });

        it('should include line details for gutter decorations', () => {
            const result = parser.parseJsonCoverage(mockIstanbulData);

            const appComponent = result.get('src/app.component.ts');
            expect(appComponent).toBeDefined();
            expect(appComponent!.lines.details).toBeDefined();

            const lineDetails = appComponent!.lines.details!;
            expect(lineDetails.length).toBe(3); // 3 statements mapped to lines

            // Check specific line details
            const line1 = lineDetails.find(detail => detail.line === 1);
            expect(line1).toBeDefined();
            expect(line1!.covered).toBe(true);
            expect(line1!.count).toBe(1);

            const line25 = lineDetails.find(detail => detail.line === 25);
            expect(line25).toBeDefined();
            expect(line25!.covered).toBe(false);
            expect(line25!.count).toBe(0);
        });

        it('should handle empty Istanbul coverage', () => {
            const result = parser.parseJsonCoverage('{}');
            expect(result.size).toBe(0);
        });

        it('should handle invalid JSON gracefully', () => {
            const result = parser.parseJsonCoverage('invalid json');
            expect(result.size).toBe(0); // Should return empty map instead of throwing
        });
    });

    describe('parseHtmlCoverage', () => {
        it('should extract coverage from embedded JSON', () => {
            const htmlContent = `
                <html>
                <script>
                window.__coverage__ = {
                    "src/app.component.ts": {
                        "s": {"0": 1, "1": 0, "2": 1},
                        "f": {"0": 1, "1": 0},
                        "b": {"0": [1, 0]},
                        "statementMap": {
                            "0": {"start": {"line": 1}},
                            "1": {"start": {"line": 2}},
                            "2": {"start": {"line": 3}}
                        }
                    }
                };
                </script>
                </html>
            `;

            const result = parser.parseHtmlCoverage(htmlContent);

            expect(result.size).toBe(1);
            const coverage = result.get('src/app.component.ts');
            expect(coverage).toBeDefined();
            expect(coverage!.statements.percentage).toBe(67); // 2/3 statements covered
        });

        it('should handle HTML without embedded coverage', () => {
            const htmlContent = '<html><body>No coverage data</body></html>';
            const result = parser.parseHtmlCoverage(htmlContent);
            expect(result.size).toBe(0);
        });

        it('should handle malformed HTML gracefully', () => {
            const htmlContent = '<html><script>window.__coverage__ = invalid;</script></html>';
            const result = parser.parseHtmlCoverage(htmlContent);
            expect(result.size).toBe(0);
        });
    });

    describe('Edge cases and error handling', () => {
        it('should handle files with zero coverage', () => {
            const jsonCoverage = JSON.stringify({
                'src/uncovered.ts': {
                    s: { '0': 0, '1': 0 },
                    f: { '0': 0 },
                    b: { '0': [0, 0] },
                    statementMap: {
                        '0': { start: { line: 1 } },
                        '1': { start: { line: 2 } },
                    },
                },
            });

            const result = parser.parseJsonCoverage(jsonCoverage);

            expect(result.size).toBe(1);
            const coverage = result.get('src/uncovered.ts');
            expect(coverage).toBeDefined();
            expect(coverage!.statements.percentage).toBe(0);
            expect(coverage!.functions.percentage).toBe(0);
            expect(coverage!.lines.percentage).toBe(0);
        });

        it('should handle files with 100% coverage', () => {
            const jsonCoverage = JSON.stringify({
                'src/perfect.ts': {
                    s: { '0': 5, '1': 3 },
                    f: { '0': 2 },
                    b: { '0': [2, 1] },
                    statementMap: {
                        '0': { start: { line: 1 } },
                        '1': { start: { line: 2 } },
                    },
                },
            });

            const result = parser.parseJsonCoverage(jsonCoverage);

            expect(result.size).toBe(1);
            const coverage = result.get('src/perfect.ts');
            expect(coverage).toBeDefined();
            expect(coverage!.statements.percentage).toBe(100);
            expect(coverage!.functions.percentage).toBe(100);
            expect(coverage!.lines.percentage).toBe(100);
        });

        it('should normalize file paths consistently', () => {
            const jsonCoverage = JSON.stringify({
                'src\\windows\\path.ts': {
                    s: { '0': 1 },
                    f: { '0': 1 },
                    b: {},
                    statementMap: {
                        '0': { start: { line: 1 } },
                    },
                },
            });

            const result = parser.parseJsonCoverage(jsonCoverage);

            expect(result.size).toBe(1);
            expect(result.has('src/windows/path.ts')).toBe(true);
        });
    });
});
