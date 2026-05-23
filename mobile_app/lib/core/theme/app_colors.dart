import 'package:flutter/material.dart';

/// Apex Masterpiece Identity Colors
class AppColors {
  // Deep Carbon Black Backgrounds
  static const Color background = Color(0xFF020617);
  static const Color surface = Color(0xFF000000);
  static const Color surfaceGlass = Color(0x0AFFFFFF); // Very subtle white for glassmorphism
  
  // Accents: Cyan Glow and Emerald Green
  static const Color cyanAccent = Color(0xFF06B6D4);
  static const Color emeraldAccent = Color(0xFF10B981);

  // Platinum Silver Text
  static const Color textPrimary = Color(0xFFE2E8F0);
  static const Color textMuted = Color(0xFF94A3B8);
  
  // Borders
  static const Color borderCyan = Color(0x3306B6D4); // 20% opacity
  static const Color borderEmerald = Color(0x3310B981); // 20% opacity

  // Gradients
  static const LinearGradient primaryGradient = LinearGradient(
    colors: [cyanAccent, emeraldAccent],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );
}
