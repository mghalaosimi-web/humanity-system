import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';

class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _messagesScrollController = ScrollController();

  List<dynamic> _conversations = [];
  List<dynamic> _messages = [];
  Map<String, dynamic>? _activeConversation;
  bool _isLoading = true;
  bool _isMessagesLoading = false;
  bool _isSending = false;
  String? _error;

  bool get _canRead =>
      Permissions.canAccessSection(ApiService().currentUser, 'chat');
  bool get _canCreate =>
      Permissions.can(ApiService().currentUser, 'chat', 'create');

  @override
  void initState() {
    super.initState();
    _fetchConversations();
  }

  Future<void> _fetchConversations() async {
    if (!_canRead) {
      setState(() {
        _error = Permissions.deniedMessage('المحادثات');
        _isLoading = false;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final response = await ApiService().getChatConversations();
      final conversations = response['data'] as List<dynamic>? ?? <dynamic>[];
      if (!mounted) {
        return;
      }

      setState(() {
        _conversations = conversations;
        _isLoading = false;
      });

      if (_activeConversation == null && conversations.isNotEmpty) {
        await _selectConversation(
            Map<String, dynamic>.from(conversations.first as Map));
      }
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() {
        _error = 'تعذر تحميل المحادثات.';
        _isLoading = false;
      });
    }
  }

  Future<void> _selectConversation(Map<String, dynamic> conversation) async {
    setState(() {
      _activeConversation = conversation;
      _isMessagesLoading = true;
      _messages = [];
    });

    try {
      final response = await ApiService().getChatMessages(
        conversationId: asInt(conversation['id']),
        limit: 50,
      );
      if (!mounted) {
        return;
      }

      setState(() {
        _messages = response['data'] as List<dynamic>? ?? <dynamic>[];
        _isMessagesLoading = false;
      });

      _scrollToBottom();
      await _fetchConversationsSilently();
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() {
        _messages = [];
        _isMessagesLoading = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر تحميل الرسائل.')),
      );
    }
  }

  Future<void> _fetchConversationsSilently() async {
    try {
      final response = await ApiService().getChatConversations();
      if (!mounted) {
        return;
      }
      setState(() {
        _conversations = response['data'] as List<dynamic>? ?? <dynamic>[];
      });
    } catch (_) {}
  }

  Future<void> _sendMessage() async {
    if (!_canCreate || _activeConversation == null) {
      return;
    }

    final text = _messageController.text.trim();
    if (text.isEmpty) {
      return;
    }

    setState(() => _isSending = true);
    try {
      final message = await ApiService().sendChatMessage(
        conversationId: asInt(_activeConversation!['id']),
        message: text,
      );
      if (!mounted) {
        return;
      }

      setState(() {
        _messages = [..._messages, message];
        _messageController.clear();
        _isSending = false;
      });
      _scrollToBottom();
      await _fetchConversationsSilently();
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() => _isSending = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر إرسال الرسالة.')),
      );
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_messagesScrollController.hasClients) {
        _messagesScrollController.animateTo(
          _messagesScrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المحادثات'),
      body: _isLoading
          ? const Center(
              child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(
                  subtitle: _error!, onRetry: _fetchConversations)
              : LayoutBuilder(
                  builder: (context, constraints) {
                    final isWide = constraints.maxWidth >= 820;

                    if (!isWide && _activeConversation != null) {
                      return _ConversationPane(
                        conversation: _activeConversation,
                        messages: _messages,
                        isLoading: _isMessagesLoading,
                        canSend: _canCreate,
                        isSending: _isSending,
                        controller: _messageController,
                        scrollController: _messagesScrollController,
                        onBack: () =>
                            setState(() => _activeConversation = null),
                        onRefresh: () =>
                            _selectConversation(_activeConversation!),
                        onSend: _sendMessage,
                      );
                    }

                    if (!isWide) {
                      return _ConversationListPane(
                        conversations: _conversations,
                        activeConversationId: _activeConversation == null
                            ? null
                            : asInt(_activeConversation!['id']),
                        onRefresh: _fetchConversations,
                        onTap: (conversation) =>
                            _selectConversation(conversation),
                      );
                    }

                    return Row(
                      children: [
                        SizedBox(
                          width: 320,
                          child: _ConversationListPane(
                            conversations: _conversations,
                            activeConversationId: _activeConversation == null
                                ? null
                                : asInt(_activeConversation!['id']),
                            onRefresh: _fetchConversations,
                            onTap: (conversation) =>
                                _selectConversation(conversation),
                          ),
                        ),
                        const VerticalDivider(width: 1, color: Colors.white12),
                        Expanded(
                          child: _activeConversation == null
                              ? const PremiumEmptyState(
                                  title: 'اختر محادثة لعرض الرسائل.',
                                  icon: Icons.chat_bubble_outline_rounded,
                                )
                              : _ConversationPane(
                                  conversation: _activeConversation,
                                  messages: _messages,
                                  isLoading: _isMessagesLoading,
                                  canSend: _canCreate,
                                  isSending: _isSending,
                                  controller: _messageController,
                                  scrollController: _messagesScrollController,
                                  onRefresh: () =>
                                      _selectConversation(_activeConversation!),
                                  onSend: _sendMessage,
                                ),
                        ),
                      ],
                    );
                  },
                ),
    );
  }

  @override
  void dispose() {
    _messageController.dispose();
    _messagesScrollController.dispose();
    super.dispose();
  }
}

class _ConversationListPane extends StatelessWidget {
  final List<dynamic> conversations;
  final int? activeConversationId;
  final Future<void> Function() onRefresh;
  final void Function(Map<String, dynamic>) onTap;

  const _ConversationListPane({
    required this.conversations,
    required this.activeConversationId,
    required this.onRefresh,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    if (conversations.isEmpty) {
      return const PremiumEmptyState(
        title: 'لا توجد محادثات متاحة.',
        icon: Icons.chat_bubble_outline_rounded,
      );
    }

    return RefreshIndicator(
      color: const Color(0xFF10B981),
      backgroundColor: const Color(0xFF111C2E),
      onRefresh: onRefresh,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: conversations.length,
        itemBuilder: (context, index) {
          final conversation =
              Map<String, dynamic>.from(conversations[index] as Map);
          final isActive = activeConversationId == asInt(conversation['id']);
          final unreadCount = asInt(conversation['unreadCount']);
          return Container(
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color:
                  isActive ? const Color(0xFF163024) : const Color(0xFF111C2E),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(
                color: isActive
                    ? const Color(0xFF10B981).withValues(alpha: 0.4)
                    : Colors.white.withValues(alpha: 0.05),
              ),
            ),
            child: ListTile(
              onTap: () => onTap(conversation),
              title: Text(
                asText(conversation['name'], fallback: 'محادثة'),
                style: const TextStyle(
                    color: Colors.white, fontWeight: FontWeight.bold),
              ),
              subtitle: Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  asText(conversation['lastMessage'],
                      fallback: 'لا توجد رسائل بعد.'),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Colors.white54),
                ),
              ),
              trailing: unreadCount > 0
                  ? Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.redAccent,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        '$unreadCount',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    )
                  : const Icon(Icons.chevron_left_rounded,
                      color: Colors.white30),
            ),
          );
        },
      ),
    );
  }
}

class _ConversationPane extends StatelessWidget {
  final Map<String, dynamic>? conversation;
  final List<dynamic> messages;
  final bool isLoading;
  final bool canSend;
  final bool isSending;
  final TextEditingController controller;
  final ScrollController scrollController;
  final VoidCallback? onBack;
  final Future<void> Function() onRefresh;
  final Future<void> Function() onSend;

  const _ConversationPane({
    required this.conversation,
    required this.messages,
    required this.isLoading,
    required this.canSend,
    required this.isSending,
    required this.controller,
    required this.scrollController,
    this.onBack,
    required this.onRefresh,
    required this.onSend,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: const BoxDecoration(
            color: Color(0xFF111C2E),
            border: Border(bottom: BorderSide(color: Colors.white12)),
          ),
          child: Row(
            children: [
              if (onBack != null)
                IconButton(
                  onPressed: onBack,
                  icon: const Icon(Icons.arrow_back_rounded,
                      color: Colors.white70),
                ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      asText(conversation?['name'], fallback: 'محادثة'),
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 18,
                          fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      asText(conversation?['type'], fallback: 'chat'),
                      style:
                          const TextStyle(color: Colors.white54, fontSize: 12),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: onRefresh,
                icon: const Icon(Icons.refresh_rounded, color: Colors.white70),
              ),
            ],
          ),
        ),
        Expanded(
          child: isLoading
              ? const Center(
                  child: CircularProgressIndicator(color: Color(0xFF10B981)))
              : messages.isEmpty
                  ? const PremiumEmptyState(
                      title: 'لا توجد رسائل في هذه المحادثة بعد.',
                      icon: Icons.mark_chat_unread_outlined,
                    )
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: onRefresh,
                      child: ListView.builder(
                        controller: scrollController,
                        padding: const EdgeInsets.all(16),
                        itemCount: messages.length,
                        itemBuilder: (context, index) {
                          final message =
                              Map<String, dynamic>.from(messages[index] as Map);
                          final sender = Map<String, dynamic>.from(
                            (message['sender'] as Map?)
                                    ?.cast<String, dynamic>() ??
                                <String, dynamic>{},
                          );
                          return _MessageBubble(
                            senderName:
                                asText(sender['name'], fallback: 'مستخدم'),
                            content: asText(message['message'], fallback: ''),
                            isFile: asText(message['type'], fallback: 'text') !=
                                'text',
                            createdAt: formatDate(message['createdAt']),
                          );
                        },
                      ),
                    ),
        ),
        if (canSend)
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            decoration: const BoxDecoration(
              color: Color(0xFF111C2E),
              border: Border(top: BorderSide(color: Colors.white12)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: controller,
                    style: const TextStyle(color: Colors.white),
                    onSubmitted: (_) => onSend(),
                    minLines: 1,
                    maxLines: 4,
                    decoration: InputDecoration(
                      hintText: 'اكتب رسالتك هنا...',
                      hintStyle: const TextStyle(color: Colors.white38),
                      filled: true,
                      fillColor: const Color(0xFF0F172A),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                FloatingActionButton.small(
                  heroTag: null,
                  backgroundColor: const Color(0xFF10B981),
                  onPressed: isSending ? null : onSend,
                  child: isSending
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white),
                        )
                      : const Icon(Icons.send_rounded, color: Colors.white),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _MessageBubble extends StatelessWidget {
  final String senderName;
  final String content;
  final bool isFile;
  final String createdAt;

  const _MessageBubble({
    required this.senderName,
    required this.content,
    required this.isFile,
    required this.createdAt,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF111C2E),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            senderName,
            style: const TextStyle(
                color: Color(0xFF10B981),
                fontWeight: FontWeight.bold,
                fontSize: 12),
          ),
          const SizedBox(height: 8),
          Text(
            content,
            style: const TextStyle(color: Colors.white70, height: 1.5),
          ),
          if (isFile) ...[
            const SizedBox(height: 8),
            const Text(
              'رسالة مرفق',
              style: TextStyle(
                  color: Colors.amber,
                  fontSize: 12,
                  fontWeight: FontWeight.bold),
            ),
          ],
          const SizedBox(height: 8),
          Text(
            createdAt,
            style: const TextStyle(color: Colors.white38, fontSize: 11),
          ),
        ],
      ),
    );
  }
}
