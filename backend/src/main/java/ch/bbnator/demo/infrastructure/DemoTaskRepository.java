package ch.bbnator.demo.infrastructure;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
import java.util.UUID;

public interface DemoTaskRepository extends JpaRepository<DemoTaskEntity, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from DemoTaskEntity t where t.id = :id and t.tenantId = :tenant")
    Optional<DemoTaskEntity> findByIdForUpdate(@Param("id") UUID id, @Param("tenant") String tenant);
}
