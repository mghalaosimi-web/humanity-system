import 'package:flutter/material.dart';

class PremiumSnackbar {
  static void show(BuildContext context, String message, {String type = 'info'}) {
    Color bgColor;
    IconData icon;

    switch (type) {
      case 'success':
        bgColor = const Color(0xFF10B981); // Emerald
        icon = Icons.check_circle_outline;
        break;
      case 'error':
        bgColor = Colors.redAccent;
        icon = Icons.error_outline;
        break;
      case 'warning':
        bgColor = Colors.amber;
        icon = Icons.warning_amber_rounded;
        break;
      case 'info':
      default:
        bgColor = const Color(0xFF00D4FF); // Teal/Cyan
        icon = Icons.info_outline;
        break;
    }

    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Icon(icon, color: Colors.white, size: 24),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                message,
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
        backgroundColor: bgColor,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        margin: const EdgeInsets.all(16),
        elevation: 10,
        duration: const Duration(seconds: 4),
      ),
    );
  }

  static void showError(BuildContext context, String message) => show(context, message, type: 'error');
  static void showSuccess(BuildContext context, String message) => show(context, message, type: 'success');
  static void showWarning(BuildContext context, String message) => show(context, message, type: 'warning');
  static void showInfo(BuildContext context, String message) => show(context, message, type: 'info');
}
