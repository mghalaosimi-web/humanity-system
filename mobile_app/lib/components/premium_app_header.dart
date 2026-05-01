import 'package:flutter/material.dart';

class PremiumAppHeader extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final bool showMenu;

  const PremiumAppHeader({
    super.key,
    required this.title,
    this.showMenu = false,
  });

  @override
  Widget build(BuildContext context) {
    return AppBar(
      backgroundColor: Colors.transparent,
      elevation: 0,
      centerTitle: true,
      leading: showMenu
          ? IconButton(
              icon: const Icon(Icons.menu, color: Colors.white),
              onPressed: () => Scaffold.of(context).openDrawer(),
            )
          : const BackButton(color: Colors.white),
      title: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Image.asset('assets/logo.png', height: 28, errorBuilder: (context, error, stackTrace) {
            // Fallback hexagon if logo is missing
            return const Icon(Icons.hexagon_outlined, color: Color(0xFFF59E0B));
          }),
          const SizedBox(width: 8),
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
        ],
      ),
      actions: [
        if (showMenu)
          IconButton(
            icon: const Icon(Icons.notifications_outlined, color: Colors.white54),
            onPressed: () {
              // Notifications
            },
          ),
      ],
    );
  }

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);
}
