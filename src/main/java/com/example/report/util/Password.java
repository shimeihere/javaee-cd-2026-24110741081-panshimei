package com.example.report.util;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * 密码加盐哈希（PBKDF2WithHmacSHA1）。
 *
 * 存储格式：pbkdf2$sha1$65536$<盐 Base64>$<哈希 Base64>
 *   - 盐：每个用户 16 字节随机数（SecureRandom），同一密码两次入库的哈希也不同；
 *   - 迭代：65536 次，拉高离线暴力破解的成本；
 *   - 输出：256 bit，足够抗碰撞；
 *   - 只用 JDK 自带的 javax.crypto，不引第三方库，符合课程基线（JDK 8 / Servlet / JDBC）。
 *
 * 旧库兼容：verify() 遇到不带 pbkdf2$ 前缀的历史明文仍按明文比对，
 * 便于已有数据平滑迁移；新写入一律 hash()，迁移完成后可以删掉这段回退。
 */
public final class Password {

    public static final String PREFIX = "pbkdf2$sha1$";
    private static final String ALGORITHM = "PBKDF2WithHmacSHA1";
    private static final int ITERATIONS = 65536;
    private static final int SALT_BYTES = 16;
    private static final int KEY_BITS = 256;
    private static final SecureRandom RANDOM = new SecureRandom();

    private Password() {
    }

    /** 把明文转成可入库的加盐哈希串；已经是哈希串的原样返回，避免重复加密。 */
    public static String hash(String plain) {
        if (plain == null || plain.startsWith(PREFIX)) {
            return plain;
        }
        byte[] salt = new byte[SALT_BYTES];
        RANDOM.nextBytes(salt);
        byte[] dk = derive(plain, salt, ITERATIONS);
        return PREFIX + ITERATIONS + "$"
                + Base64.getEncoder().encodeToString(salt) + "$"
                + Base64.getEncoder().encodeToString(dk);
    }

    /** 校验明文与库里的值是否匹配；兼容历史明文。 */
    public static boolean verify(String plain, String stored) {
        if (plain == null || stored == null) {
            return false;
        }
        if (!stored.startsWith(PREFIX)) {
            return MessageDigest.isEqual(plain.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                    stored.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }
        String[] parts = stored.split("\\$");
        if (parts.length != 5) {
            return false;
        }
        try {
            int iterations = Integer.parseInt(parts[2]);
            byte[] salt = Base64.getDecoder().decode(parts[3]);
            byte[] expected = Base64.getDecoder().decode(parts[4]);
            byte[] actual = derive(plain, salt, iterations);
            return MessageDigest.isEqual(expected, actual);
        } catch (RuntimeException e) {
            // 格式坏了、Base64 非法、迭代数不是数字：一律当作校验失败，不抛给登录流程
            return false;
        }
    }

    private static byte[] derive(String plain, byte[] salt, int iterations) {
        PBEKeySpec spec = new PBEKeySpec(plain.toCharArray(), salt, iterations, KEY_BITS);
        try {
            return SecretKeyFactory.getInstance(ALGORITHM).generateSecret(spec).getEncoded();
        } catch (Exception e) {
            throw new IllegalStateException("PBKDF2 计算失败", e);
        } finally {
            spec.clearPassword();
        }
    }

    /** 生成演示库用的哈希串：java -cp classes com.example.report.util.Password <明文>... */
    public static void main(String[] args) {
        for (String plain : args) {
            System.out.println(plain + "\t" + hash(plain));
        }
    }
}
