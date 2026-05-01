import 'package:flutter/material.dart';
import 'premium_button.dart';

class PremiumSuccessDialog {
  static void show({
    required BuildContext context,
    required String title,
    required String message,
    required VoidCallback onAddAnother,
    required VoidCallback onViewRecord,
    required VoidCallback onGoBack,
  }) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) {
        return Dialog(
          backgroundColor: Colors.transparent,
          elevation: 0,
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: const Color(0xFF0B1D2A),
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: const Color(0xFF00E5A8).withOpacity(0.3), width: 2),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withOpacity(0.5),
                  blurRadius: 20,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF00E5A8).withOpacity(0.1),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.check_circle_rounded, color: Color(0xFF00E5A8), size: 64),
                ),
                const SizedBox(height: 16),
                Text(
                  title,
                  style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  message,
                  style: const TextStyle(color: Colors.white70, fontSize: 14),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                PremiumButton(
                  label: 'إضافة جديد',
                  onPressed: () {
                    Navigator.pop(context);
                    onAddAnother();
                  },
                  color: const Color(0xFF10B981),
                  icon: Icons.add_circle_outline,
                ),
                const SizedBox(height: 12),
                PremiumButton(
                  label: 'عرض السجل',
                  onPressed: () {
                    Navigator.pop(context);
                    onViewRecord();
                  },
                  color: const Color(0xFF00D4FF),
                  icon: Icons.list_alt_rounded,
                ),
                const SizedBox(height: 12),
                TextButton.icon(
                  onPressed: () {
                    Navigator.pop(context);
                    onGoBack();
                  },
                  icon: const Icon(Icons.arrow_back_rounded, color: Colors.white54),
                  label: const Text('الرجوع للقائمة', style: TextStyle(color: Colors.white54)),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
