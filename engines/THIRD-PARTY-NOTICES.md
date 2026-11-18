# Third-party notices

## iztro

The Zi Wei main-star brightness table in `src/ziwei-brightness.ts` comes from iztro
(https://github.com/SylarLong/iztro), used under the MIT License:

```
MIT License

Copyright (c) 2023 All Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Test-only references (not shipped, not needed to run the engines)

- Swiss Ephemeris (pyswisseph), AGPL or commercial licence: run locally by `tools/make-swiss-fixtures.py` to make reference numbers. The numbers in `test/fixtures` are measurements, not Swiss Ephemeris code or data files.
- lunar-javascript (MIT) and iztro (MIT): run by `tools/make-fixtures.mjs` to make reference charts.
