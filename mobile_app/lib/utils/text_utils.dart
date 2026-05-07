import 'dart:convert';

bool looksLikeArabicMojibake(String value) {
  return value.contains('ï') ||
      value.contains('Ø') ||
      value.contains('Ù') ||
      value.contains('ط') ||
      value.contains('ظ');
}

String repairArabicText(String value) {
  var current = value;

  for (var i = 0; i < 2; i++) {
    if (!looksLikeArabicMojibake(current)) {
      return current;
    }

    try {
      final repaired = utf8.decode(latin1.encode(current), allowMalformed: true);
      if (repaired != current) {
        current = repaired;
        continue;
      }
    } catch (_) {}

    try {
      final repaired = utf8.decode(current.codeUnits, allowMalformed: true);
      if (repaired != current) {
        current = repaired;
      }
    } catch (_) {}
  }

  return current;
}

dynamic normalizeApiData(dynamic value) {
  if (value is String) {
    return repairArabicText(value);
  }

  if (value is List) {
    return value.map(normalizeApiData).toList();
  }

  if (value is Map) {
    return value.map(
      (key, mapValue) => MapEntry(key, normalizeApiData(mapValue)),
    );
  }

  return value;
}

String asText(dynamic value, {String fallback = '-'}) {
  if (value == null) {
    return fallback;
  }

  final text = repairArabicText(value.toString()).trim();
  return text.isEmpty ? fallback : text;
}

String formatDate(dynamic value) {
  if (value == null) {
    return '-';
  }

  final text = value.toString();
  if (text.length >= 10) {
    return text.substring(0, 10);
  }

  return text;
}

double asDouble(dynamic value) {
  if (value is num) {
    return value.toDouble();
  }

  if (value == null) {
    return 0;
  }

  return double.tryParse(value.toString()) ?? 0;
}

int asInt(dynamic value) {
  if (value is int) {
    return value;
  }

  if (value is num) {
    return value.toInt();
  }

  if (value == null) {
    return 0;
  }

  return int.tryParse(value.toString()) ?? 0;
}
