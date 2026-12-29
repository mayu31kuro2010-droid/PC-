import { supabase } from './supabaseClient';

// 1. 自作usersテーブルへの同期（AuthのIDと一致させてRLSと外部キー制約を保つ）
export async function syncUserRecord(userId: string, email: string) {
  // 1. まず現在の ID で検索
  const { data: userById } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (userById) return userById;

  // 2. 同じメールアドレスの古いレコードがあれば削除して作り直す
  if (email) {
    await supabase
      .from('users')
      .delete()
      .eq('email', email);
  }

  // 3. 現在の新しい ID で新規登録（同時実行による重複エラーは許容）
  const { error: insertError } = await supabase
    .from('users')
    .upsert(
      { id: userId, email: email || '' },
      { onConflict: 'id', ignoreDuplicates: true }
    );

  if (insertError && insertError.code !== '23505') {
    console.error('Supabase syncUserRecord detail:', insertError.message, insertError.code);
  }

  // 4. 登録された（または並行処理で先に登録された）レコードを取得して返す
  const { data: finalUser } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  return finalUser || { id: userId, email: email || '' };
}

// 2. メール＆パスワードで新規登録（Sign Up）
export async function signUpWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });
  if (error) throw error;
  if (!data.user) throw new Error('ユーザー情報の取得に失敗しました');
  return await syncUserRecord(data.user.id, email);
}

// 3. メール＆パスワードでログイン（Sign In）
export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  if (!data.user) throw new Error('ユーザー情報の取得に失敗しました');
  return await syncUserRecord(data.user.id, email);
}

// 4. Googleアカウントでログイン（OAuth）
export async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) throw error;
  return data;
}

// 5. GitHubアカウントでログイン（OAuth）
export async function signInWithGitHub() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined,
    },
  });
  if (error) throw error;
  return data;
}

// 6. ログアウト
export async function signOutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// 6.5 診断スクリーンショットをSupabase Storageへアップロード
export async function uploadDiagnosisScreenshot(file: File): Promise<string> {
  const fileExt = file.name.split('.').pop() || 'png';
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
  const filePath = `screenshots/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('diagnosis-images')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from('diagnosis-images')
    .getPublicUrl(filePath);

  return data.publicUrl;
}

// 7. 診断結果の保存（Create）
export async function createDiagnosis(diagnosisData: {
  user_id: string;
  cpu_usage: number;
  memory_usage: number;
  browser: string;
  work_status: string;
  load_score: number;
  causes: string[];
  actions: string[];
  screenshot_url?: string | null;
}) {
  const { data, error } = await supabase
    .from('diagnoses')
    .insert([diagnosisData])
    .select()
    .single();

  if (error) throw error;
  return data;
}

// 8. 診断履歴の一覧取得（Read）
export async function getDiagnosesByUser(userId: string) {
  const { data, error } = await supabase
    .from('diagnoses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
}

// 9. 診断履歴の削除（Delete）
export async function deleteDiagnosis(diagnosisId: string) {
  const { error } = await supabase
    .from('diagnoses')
    .delete()
    .eq('id', diagnosisId);

  if (error) throw error;
  return true;
}

// 10. プロフィールアイコンのアップロード＆usersテーブル更新
export async function uploadUserAvatar(userId: string, file: File): Promise<string> {
  const fileExt = file.name.split('.').pop() || 'png';
  const fileName = `${userId}_${Date.now()}.${fileExt}`;
  const filePath = `user-avatars/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from('avatars')
    .getPublicUrl(filePath);

  const publicUrl = data.publicUrl;

  const { error: updateError } = await supabase
    .from('users')
    .update({ avatar_url: publicUrl })
    .eq('id', userId);

  if (updateError) throw updateError;

  return publicUrl;
}

// 11. ユーザー情報の取得（avatar_url含む）
export async function getUserProfile(userId: string) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

// lib/diagnosisService.ts の末尾に追加
export function formatJSTDate(dateStr?: string): string {
  if (!dateStr) return '-'
  // 末尾に Z やタイムゾーン指定(+09:00等)がない場合は UTC として扱うために Z を付与
  const normalized = /Z|[+-]\d{2}:?\d{2}$/.test(dateStr) ? dateStr : `${dateStr}Z`
  return new Date(normalized).toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
  })
}

