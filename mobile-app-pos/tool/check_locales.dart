import 'dart:convert';
import 'dart:io';

/// Validates 100% key, empty-value, duplicate-phrase, and `{param}` placeholder
/// parity across all active locales registered in `lib/core/localization/app_i18n.dart`,
/// and verifies that `lib/` contains zero leftover hardcoded Bengali UI strings
/// or `isBn` / `locale == 'bn'` UI ternaries.
///
/// Run with: `dart run tool/check_locales.dart`
void main(List<String> args) {
  final root = Directory.current;
  final i18nFile = File('${root.path}/lib/core/localization/app_i18n.dart');
  final localesDir = Directory('${root.path}/assets/locales');
  const baseLocale = 'en';

  if (!i18nFile.existsSync()) {
    stderr.writeln('ERROR: Could not find ${i18nFile.path}');
    exit(1);
  }

  final activeCodes = _parseActiveLocales(i18nFile.readAsStringSync());
  if (!activeCodes.contains(baseLocale)) {
    stderr.writeln('ERROR: Base locale "$baseLocale" must be active in AppLocales.supported.');
    exit(1);
  }

  final parsed = <String, Map<String, dynamic>>{};
  final flattened = <String, Map<String, dynamic>>{};
  var errors = 0;

  for (final code in activeCodes) {
    final file = File('${localesDir.path}/$code.json');
    if (!file.existsSync()) {
      stderr.writeln('ERROR: Missing locale file ${file.path}');
      errors++;
      continue;
    }
    try {
      final decoded = jsonDecode(file.readAsStringSync());
      if (decoded is! Map<String, dynamic>) {
        stderr.writeln('ERROR [$code.json]: Root JSON must be an object.');
        errors++;
        continue;
      }
      parsed[code] = decoded;
      flattened[code] = _flatten(decoded);
    } catch (e) {
      stderr.writeln('ERROR [$code.json]: Invalid JSON: $e');
      errors++;
    }
  }

  final baseFlat = flattened[baseLocale];
  if (baseFlat == null) exit(1);

  for (final entry in flattened.entries) {
    final code = entry.key;
    final flat = entry.value;
    final raw = parsed[code]!;

    // 1. Empty / non-string leaf values
    final invalidVals = <String>[];
    flat.forEach((k, v) {
      if (v is! String || v.trim().isEmpty) invalidVals.add(k);
    });
    if (invalidVals.isNotEmpty) {
      stderr.writeln('ERROR [$code.json]: ${invalidVals.length} empty/non-string values (e.g. ${invalidVals.take(5).join(', ')})');
      errors++;
    }

    // 2. Normalized phrase duplicates
    final phrases = raw['phrases'];
    if (phrases is Map<String, dynamic>) {
      final seen = <String, String>{};
      final dups = <String>[];
      for (final k in phrases.keys) {
        final norm = _normPhrase(k);
        if (seen.containsKey(norm)) {
          dups.add('"${seen[norm]}" vs "$k"');
        } else {
          seen[norm] = k;
        }
      }
      if (dups.isNotEmpty) {
        stderr.writeln('ERROR [$code.json]: ${dups.length} normalized phrase duplicates (e.g. ${dups.take(5).join('; ')})');
        errors++;
      }
    }

    if (code == baseLocale) continue;

    // 3. Key & placeholder parity against base locale
    final missing = <String>[];
    final extra = <String>[];
    final phMismatches = <String>[];

    baseFlat.forEach((k, baseVal) {
      if (!flat.containsKey(k)) {
        missing.add(k);
        return;
      }
      final basePh = _extractPlaceholders(baseVal.toString());
      final curPh = _extractPlaceholders(flat[k].toString());
      if (basePh.join(',') != curPh.join(',')) {
        phMismatches.add('$k (expected {${basePh.join(', ')}} got {${curPh.join(', ')}})');
      }
    });

    for (final k in flat.keys) {
      if (!baseFlat.containsKey(k)) extra.add(k);
    }

    if (missing.isNotEmpty) {
      stderr.writeln('ERROR [$code.json]: Missing ${missing.length} keys (e.g. ${missing.take(5).join(', ')})');
      errors++;
    }
    if (extra.isNotEmpty) {
      stderr.writeln('ERROR [$code.json]: ${extra.length} extra keys (e.g. ${extra.take(5).join(', ')})');
      errors++;
    }
    if (phMismatches.isNotEmpty) {
      stderr.writeln('ERROR [$code.json]: ${phMismatches.length} placeholder mismatches (e.g. ${phMismatches.take(5).join('; ')})');
      errors++;
    }
  }

  // 4. Scan lib/ for leftover hardcoded Bengali UI strings or isBn/locale=='bn' ternaries
  final allowedFiles = {
    'lib/core/localization/app_i18n.dart',
    'lib/core/utils/number_utils.dart',
  };
  final bnRegex = RegExp(r'[\u0980-\u09F2\u09F4-\u09FF]');
  final hardLocaleRegex = RegExp(
    r"\bisBn\b|locale\s*[=!]=\s*['"
    '"'
    r"](?:bn|en)['"
    '"'
    r"]",
  );
  final libDir = Directory('${root.path}/lib');
  final violations = <String>[];

  for (final entity in libDir.listSync(recursive: true)) {
    if (entity is! File || !entity.path.endsWith('.dart')) continue;
    final rel = entity.path
        .substring(root.path.length + 1)
        .replaceAll('\\', '/');
    if (allowedFiles.contains(rel)) continue;

    final lines = entity.readAsLinesSync();
    for (var i = 0; i < lines.length; i++) {
      final line = lines[i];
      if (line.trimLeft().startsWith('//')) continue;
      if (bnRegex.hasMatch(line) || hardLocaleRegex.hasMatch(line)) {
        violations.add('$rel:${i + 1}: ${line.trim()}');
      }
    }
  }

  if (violations.isNotEmpty) {
    stderr.writeln('ERROR [lib/]: ${violations.length} hardcoded Bangla / isBn / locale==bn occurrence(s):');
    for (final v in violations.take(20)) {
      stderr.writeln('  $v');
    }
    if (violations.length > 20) {
      stderr.writeln('  ... and ${violations.length - 20} more');
    }
    errors++;
  }

  if (errors > 0) {
    stderr.writeln('\nMobile locale validation FAILED with $errors issue group(s).');
    exit(1);
  }

  final summary = flattened.entries.map((e) => '${e.key}=${e.value.length}').join(', ');
  stdout.writeln('Mobile locale validation PASSED ($summary) — 100% key & placeholder parity, 0 hardcoded Bangla/isBn UI strings.');
}

List<String> _parseActiveLocales(String src) {
  final match = RegExp(
    r'static const List<SupportedLocale> supported\s*=\s*\[([\s\S]*?)\];',
  ).firstMatch(src);
  if (match == null) {
    throw StateError('Could not find AppLocales.supported');
  }
  final uncommented = match.group(1)!.replaceAll(RegExp(r'//.*$', multiLine: true), '');
  return RegExp(r"code:\s*'([a-zA-Z0-9_-]+)'")
      .allMatches(uncommented)
      .map((m) => m.group(1)!)
      .toList();
}

Map<String, dynamic> _flatten(Map<String, dynamic> obj, [String prefix = '']) {
  final out = <String, dynamic>{};
  obj.forEach((k, v) {
    final key = prefix.isEmpty ? k : '$prefix.$k';
    if (v is Map<String, dynamic>) {
      out.addAll(_flatten(v, key));
    } else {
      out[key] = v;
    }
  });
  return out;
}

List<String> _extractPlaceholders(String text) {
  final found = <String>{};
  for (final m in RegExp(r'\{(\w+)\}').allMatches(text)) {
    found.add(m.group(1)!);
  }
  return found.toList()..sort();
}

String _normPhrase(String s) =>
    s.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');
