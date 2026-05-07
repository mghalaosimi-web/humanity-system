import 'package:flutter/material.dart';

import 'premium_button.dart';

class PremiumErrorState extends StatelessWidget {
  final String subtitle;
  final VoidCallback onRetry;

  const PremiumErrorState({
    super.key,
    required this.subtitle,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Colors.redAccent.withValues(alpha: 0.05),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.cloud_off_rounded,
                  size: 64, color: Colors.redAccent),
            ),
            const SizedBox(height: 24),
            const Text(
              'عذرًا، حدث خطأ ما',
              style: TextStyle(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              subtitle,
              style: const TextStyle(color: Colors.white54, fontSize: 14),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            const Text(
              'تحقق من اتصال الإنترنت ثم حاول مرة أخرى',
              style: TextStyle(color: Colors.white38, fontSize: 12),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            SizedBox(
              width: 180,
              child: PremiumButton(
                label: 'إعادة المحاولة',
                onPressed: onRetry,
                color: const Color(0xFF111C2E),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
