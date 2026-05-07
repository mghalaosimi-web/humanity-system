import 'package:flutter/material.dart';

import '../components/premium_button.dart';
import '../components/premium_empty_state.dart';
import '../utils/text_utils.dart';

Widget buildSectionCard({
  required String title,
  required List<Widget> children,
  List<Widget>? actions,
}) {
  return Container(
    width: double.infinity,
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      color: const Color(0xFF111C2E),
      borderRadius: BorderRadius.circular(24),
      border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                title,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            if (actions != null) ...actions,
          ],
        ),
        const SizedBox(height: 16),
        ...children,
      ],
    ),
  );
}

Widget buildInfoRow(String label, dynamic value, {Color color = Colors.white}) {
  return Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 120,
          child: Text(
            label,
            style: const TextStyle(color: Colors.white54, fontSize: 13),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            asText(value),
            style: TextStyle(
              color: color,
              fontSize: 14,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    ),
  );
}

Widget buildActionButtons(List<Widget> children) {
  if (children.isEmpty) {
    return const SizedBox.shrink();
  }

  return Wrap(
    spacing: 12,
    runSpacing: 12,
    children: children,
  );
}

Widget buildPrimaryAction({
  required String label,
  required VoidCallback? onPressed,
  IconData? icon,
  Color color = const Color(0xFF10B981),
  bool isLoading = false,
}) {
  return SizedBox(
    width: 180,
    child: PremiumButton(
      label: label,
      icon: icon,
      color: color,
      isLoading: isLoading,
      onPressed: onPressed,
    ),
  );
}

class AccessDeniedView extends StatelessWidget {
  final String target;

  const AccessDeniedView({super.key, required this.target});

  @override
  Widget build(BuildContext context) {
    return PremiumEmptyState(
      title: 'ليس لديك صلاحية للوصول إلى $target',
      icon: Icons.lock_outline,
    );
  }
}

class AsyncBody extends StatelessWidget {
  final bool isLoading;
  final String? error;
  final Widget child;
  final VoidCallback? onRetry;

  const AsyncBody({
    super.key,
    required this.isLoading,
    required this.error,
    required this.child,
    this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return const Center(
        child: CircularProgressIndicator(color: Color(0xFF10B981)),
      );
    }

    if (error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline,
                  color: Colors.redAccent, size: 48),
              const SizedBox(height: 12),
              Text(
                error!,
                textAlign: TextAlign.center,
                style: const TextStyle(color: Colors.white70),
              ),
              if (onRetry != null) ...[
                const SizedBox(height: 16),
                buildPrimaryAction(
                  label: 'إعادة المحاولة',
                  onPressed: onRetry,
                  icon: Icons.refresh,
                  color: Colors.redAccent,
                ),
              ],
            ],
          ),
        ),
      );
    }

    return child;
  }
}
