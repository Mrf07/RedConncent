import sys

with open("src/lib/AuthContext.tsx", "r") as f:
    lines = f.readlines()

start_idx = -1
end_idx = -1

for i, line in enumerate(lines):
    if "const loginWithGoogle = (): Promise<void> => {" in line:
        start_idx = i
    if start_idx != -1 and i > start_idx and "    });" in line:
        end_idx = i
        break

if start_idx != -1 and end_idx != -1:
    new_func = """  const loginWithGoogle = async (): Promise<void> => {
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken;
      const user = result.user;

      if (!accessToken || !user.email) {
        throw new Error("Gagal mendapatkan akses dari Google.");
      }

      // Check if user is already logged in and we're just connecting Gmail
      const currentToken = localStorage.getItem('app_token');
      let stateUserId = null;
      if (currentToken && appUser) {
        stateUserId = appUser.id;
      }

      const res = await fetch('/api/auth/google/firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          name: user.displayName || '',
          access_token: accessToken,
          stateUserId
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Gagal login melalui server.');
      }

      const { token, user: dbUser } = await res.json();
      localStorage.setItem('app_token', token);
      setAppUser(dbUser);
      setGmailConnected(true);
    } catch (err: any) {
      console.error('Firebase Auth Error:', err);
      throw new Error(err.message || 'Gagal login menggunakan akun Google.');
    }
"""
    lines[start_idx:end_idx+1] = [new_func + "  };\n"]
    
    with open("src/lib/AuthContext.tsx", "w") as f:
        f.writelines(lines)
    print("Patched successfully")
else:
    print("Could not find function bounds")
