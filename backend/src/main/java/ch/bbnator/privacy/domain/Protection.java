package ch.bbnator.privacy.domain;
import java.lang.annotation.*;
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface Protection { Level value(); enum Level { A,B,C,D } }
