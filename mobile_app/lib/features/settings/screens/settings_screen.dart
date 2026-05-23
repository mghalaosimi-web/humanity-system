import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/widgets/glass_snackbar.dart';
import '../../auth/providers/auth_provider.dart';
import '../../auth/screens/login_screen.dart';

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  bool _isBackupRunning = false;
  bool _biometricEnabled = true;

  void _triggerBackup() async {
    setState(() => _isBackupRunning = true);

    try {
      // Mocking API call to /api/backup for Cloud Sync
      await Future.delayed(const Duration(seconds: 3));
      
      if (mounted) {
        GlassSnackBar.show(context, 'تم تشفير قاعدة البيانات ومزامنتها بنجاح مع Google Drive.');
      }
    } catch (e) {
      if (mounted) {
        GlassSnackBar.show(context, 'فشل النسخ الاحتياطي: الاتصال مقطوع.', isError: true);
      }
    } finally {
      if (mounted) {
        setState(() => _isBackupRunning = false);
      }
    }
  }

  void _handleLogout() async {
    // Show loading or confirm dialog if needed
    await ref.read(authProvider.notifier).logout();
    
    if (mounted) {
      // Navigate to login and remove all previous routes
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
        (route) => false,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent, // Handled by parent Dashboard stack
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: const Text(
          "إعدادات النظام",
          style: TextStyle(
            fontFamily: 'Cairo',
            fontSize: 20,
            fontWeight: FontWeight.w900,
            color: AppColors.textPrimary,
          ),
        ),
        centerTitle: true,
      ),
      body: ListView(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        physics: const BouncingScrollPhysics(),
        children: [
          // Profile / RBAC Card
          _buildProfileCard(),
          const SizedBox(height: 32),

          // Settings Group: System
          const Text(
            "النظام والحماية",
            style: TextStyle(
              fontFamily: 'Cairo',
              fontSize: 14,
              fontWeight: FontWeight.bold,
              color: AppColors.cyanAccent,
            ),
          ),
          const SizedBox(height: 16),
          
          // Backup Action
          _buildGlassListTile(
            title: "النسخ الاحتياطي السحابي",
            subtitle: "تشفير ومزامنة مع Google Drive",
            icon: Icons.cloud_sync_rounded,
            iconColor: AppColors.cyanAccent,
            onTap: _isBackupRunning ? null : _triggerBackup,
            trailing: _isBackupRunning
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(color: AppColors.cyanAccent, strokeWidth: 2),
                  )
                : const Icon(Icons.arrow_forward_ios_rounded, color: AppColors.textMuted, size: 16),
          ),
          const SizedBox(height: 12),

          // Biometrics Action
          _buildGlassListTile(
            title: "تسجيل الدخول الحيوي",
            subtitle: "استخدام البصمة / الوجه",
            icon: Icons.fingerprint_rounded,
            iconColor: AppColors.emeraldAccent,
            trailing: Switch(
              value: _biometricEnabled,
              activeColor: AppColors.emeraldAccent,
              onChanged: (val) => setState(() => _biometricEnabled = val),
            ),
          ),
          const SizedBox(height: 12),

          // Language Action
          _buildGlassListTile(
            title: "اللغة",
            subtitle: "العربية (افتراضي)",
            icon: Icons.language_rounded,
            iconColor: AppColors.textPrimary,
            trailing: const Icon(Icons.arrow_forward_ios_rounded, color: AppColors.textMuted, size: 16),
          ),
          const SizedBox(height: 48),

          // Logout Button
          GestureDetector(
            onTap: _handleLogout,
            child: Container(
              height: 56,
              decoration: BoxDecoration(
                color: Colors.redAccent.withOpacity(0.1),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.redAccent.withOpacity(0.5)),
                boxShadow: [
                  BoxShadow(
                    color: Colors.redAccent.withOpacity(0.2),
                    blurRadius: 20,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: const Center(
                child: Text(
                  "تسجيل الخروج الآمن",
                  style: TextStyle(
                    fontFamily: 'Cairo',
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: Colors.redAccent,
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 120), // Padding for bottom nav bar
        ],
      ),
    );
  }

  Widget _buildProfileCard() {
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: AppColors.surfaceGlass,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.emeraldAccent.withOpacity(0.3)),
            boxShadow: [
              BoxShadow(
                color: AppColors.emeraldAccent.withOpacity(0.05),
                blurRadius: 30,
              )
            ],
          ),
          child: Row(
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.emeraldAccent.withOpacity(0.2),
                  border: Border.all(color: AppColors.emeraldAccent),
                ),
                child: const Icon(
                  Icons.admin_panel_settings_rounded,
                  color: AppColors.emeraldAccent,
                  size: 32,
                ),
              ),
              const SizedBox(width: 20),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "م. محمد غالب",
                      style: TextStyle(
                        fontFamily: 'Cairo',
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                        color: AppColors.textPrimary,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      "المالك (System Owner)",
                      style: TextStyle(
                        fontFamily: 'Urbanist',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: AppColors.emeraldAccent,
                        letterSpacing: 1.2,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildGlassListTile({
    required String title,
    required String subtitle,
    required IconData icon,
    required Color iconColor,
    Widget? trailing,
    VoidCallback? onTap,
  }) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            highlightColor: iconColor.withOpacity(0.1),
            splashColor: iconColor.withOpacity(0.2),
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.surfaceGlass,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: iconColor.withOpacity(0.2)),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: iconColor.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(icon, color: iconColor, size: 24),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: const TextStyle(
                            fontFamily: 'Cairo',
                            fontSize: 14,
                            fontWeight: FontWeight.bold,
                            color: AppColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          subtitle,
                          style: const TextStyle(
                            fontFamily: 'Cairo',
                            fontSize: 11,
                            color: AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (trailing != null) trailing,
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
