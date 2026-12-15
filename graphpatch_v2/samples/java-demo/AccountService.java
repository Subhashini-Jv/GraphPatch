package demo;

import java.security.MessageDigest;
import java.util.Random;

public class AccountService {

    // CWE-798: a database password written in the source code
    private static final String DB_PASSWORD = "hunter2";

    // CWE-328: MD5 is a broken hash
    public byte[] hashPassword(String password) throws Exception {
        return MessageDigest.getInstance("MD5").digest(password.getBytes("UTF-8"));
    }

    // CWE-338: java.util.Random is predictable, but this value protects an account
    public String newResetToken() {
        Random random = new Random();
        return Long.toString(Math.abs(random.nextLong()));
    }
}
